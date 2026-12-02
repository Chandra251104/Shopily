<?php

namespace App\Services;

use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\Payment;
use App\Models\PaymentEvent;
use App\Models\Scopes\StoreScope;
use App\Tenancy\TenantContext;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class MidtransService
{
    public function __construct(
        private readonly InventoryService $inventoryService,
        private readonly ActivityLogger $activityLogger,
        private readonly TenantContext $tenantContext,
    ) {}

    public function isConfigured(): bool
    {
        return ! empty(config('services.midtrans.server_key'));
    }

    /**
     * Create a Snap transaction via centralized platform Midtrans Sandbox credentials.
     *
     * @throws RuntimeException|RequestException
     */
    public function createSnapTransaction(Order $order, Payment $payment): Payment
    {
        $serverKey = (string) config('services.midtrans.server_key');
        if ($serverKey === '') {
            throw new RuntimeException('Midtrans Sandbox server key is not configured on backend.');
        }

        $order->loadMissing(['customer', 'items', 'store']);

        $itemDetails = $order->items->map(fn ($item) => [
            'id' => (string) $item->sku,
            'price' => (int) round((float) $item->unit_price),
            'quantity' => (int) $item->quantity,
            'name' => mb_substr($item->product_name.' - '.$item->variant_name, 0, 50),
        ])->values()->all();

        if ((float) $order->shipping_fee > 0) {
            $itemDetails[] = [
                'id' => 'SHIPPING',
                'price' => (int) round((float) $order->shipping_fee),
                'quantity' => 1,
                'name' => 'Shipping Fee',
            ];
        }

        $payload = [
            'transaction_details' => [
                'order_id' => $payment->midtrans_order_id,
                'gross_amount' => (int) round((float) $order->grand_total),
            ],
            'item_details' => $itemDetails,
            'customer_details' => [
                'first_name' => $order->customer->name,
                'email' => $order->customer->email,
                'phone' => $order->customer->phone ?? '',
            ],
            'custom_field1' => (string) $order->store_id,
            'custom_field2' => $order->order_number,
        ];

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->post((string) config('services.midtrans.snap_url'), $payload);

        $response->throw();
        $data = $response->json();

        $payment->update([
            'snap_token' => $data['token'] ?? null,
            'snap_redirect_url' => $data['redirect_url'] ?? null,
            'raw_response' => $data,
        ]);

        return $payment->fresh();
    }

    public function verifyWebhookSignature(array $payload): bool
    {
        $serverKey = (string) config('services.midtrans.server_key');
        if ($serverKey === '') {
            return false;
        }

        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = (string) ($payload['signature_key'] ?? '');

        if ($orderId === '' || $statusCode === '' || $grossAmount === '' || $signatureKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId.$statusCode.$grossAmount.$serverKey);

        return hash_equals($expected, $signatureKey);
    }

    public function handleNotification(array $payload): Payment
    {
        if (! $this->verifyWebhookSignature($payload)) {
            throw new RuntimeException('Invalid Midtrans webhook signature.');
        }

        return $this->tenantContext->withoutTenantScope(function () use ($payload) {
            $midtransOrderId = (string) ($payload['order_id'] ?? '');

            /** @var Payment|null $payment */
            $payment = Payment::withoutGlobalScope(StoreScope::class)
                ->where('midtrans_order_id', $midtransOrderId)
                ->first();

            if (! $payment) {
                throw new RuntimeException("Payment not found for Midtrans order_id: {$midtransOrderId}");
            }

            if ((float) ($payload['gross_amount'] ?? 0) !== (float) $payment->gross_amount) {
                throw new RuntimeException('Midtrans gross_amount mismatch.');
            }

            return $this->applyStatusPayload($payment, $payload, true);
        });
    }

    /**
     * Actively query Midtrans Status API to verify payment status from backend.
     */
    public function verifyWithMidtransApi(Payment $payment): Payment
    {
        $serverKey = (string) config('services.midtrans.server_key');
        if ($serverKey === '') {
            throw new RuntimeException('Midtrans Sandbox server key is not configured on backend.');
        }

        $url = rtrim((string) config('services.midtrans.api_url'), '/').'/'.$payment->midtrans_order_id.'/status';

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->get($url);

        $response->throw();
        $payload = $response->json();

        return $this->tenantContext->withoutTenantScope(
            fn () => $this->applyStatusPayload($payment, $payload, true)
        );
    }

    public function applyStatusPayload(Payment $payment, array $payload, bool $signatureValid): Payment
    {
        return DB::transaction(function () use ($payment, $payload, $signatureValid) {
            /** @var Payment $lockedPayment */
            $lockedPayment = Payment::withoutGlobalScope(StoreScope::class)
                ->where('id', $payment->id)
                ->lockForUpdate()
                ->firstOrFail();

            /** @var Order $order */
            $order = Order::withoutGlobalScope(StoreScope::class)
                ->with(['items', 'customer'])
                ->where('id', $lockedPayment->order_id)
                ->lockForUpdate()
                ->firstOrFail();

            $transactionStatus = (string) ($payload['transaction_status'] ?? 'pending');
            $fraudStatus = $payload['fraud_status'] ?? null;
            $statusCode = isset($payload['status_code']) ? (string) $payload['status_code'] : null;
            $transactionId = $payload['transaction_id'] ?? null;

            $eventKey = implode(':', [
                $lockedPayment->midtrans_order_id,
                $transactionStatus,
                $statusCode ?? '0',
                $transactionId ?? 'none',
            ]);

            if (PaymentEvent::withoutGlobalScope(StoreScope::class)->where('event_key', $eventKey)->exists()) {
                return $lockedPayment;
            }

            PaymentEvent::create([
                'store_id' => $lockedPayment->store_id,
                'payment_id' => $lockedPayment->id,
                'event_key' => $eventKey,
                'transaction_status' => $transactionStatus,
                'status_code' => $statusCode,
                'signature_valid' => $signatureValid,
                'payload' => $payload,
                'processed_at' => now(),
                'created_at' => now(),
            ]);

            $isLateNonTerminalStatus = in_array($transactionStatus, ['pending', 'deny', 'cancel', 'expire'], true);
            $hasTerminalOrderPaymentStatus = in_array($order->payment_status, [
                Order::PAYMENT_PAID,
                Order::PAYMENT_REFUNDED,
            ], true);

            if ($isLateNonTerminalStatus && $hasTerminalOrderPaymentStatus) {
                return $lockedPayment->fresh();
            }

            $lockedPayment->transaction_status = $transactionStatus;
            $lockedPayment->fraud_status = $fraudStatus;
            $lockedPayment->payment_type = $payload['payment_type'] ?? $lockedPayment->payment_type;
            $lockedPayment->transaction_id = $transactionId ?? $lockedPayment->transaction_id;
            $lockedPayment->raw_response = $payload;

            $isPaid = $transactionStatus === 'settlement'
                || ($transactionStatus === 'capture' && ($fraudStatus === null || $fraudStatus === 'accept'));

            if ($isPaid) {
                $wasUnpaid = $order->payment_status !== Order::PAYMENT_PAID;

                $lockedPayment->paid_at = $lockedPayment->paid_at ?? now();
                $order->payment_status = Order::PAYMENT_PAID;

                if ($order->status === Order::STATUS_PENDING_PAYMENT) {
                    $order->status = Order::STATUS_PAID;
                    $order->paid_at = $order->paid_at ?? now();
                }

                if ($wasUnpaid && $order->customer) {
                    $order->customer->increment('total_orders');
                    $order->customer->total_spent = round((float) $order->customer->total_spent + (float) $order->grand_total, 2);
                    $order->customer->last_order_at = now();
                    $order->customer->save();
                }
            } elseif ($transactionStatus === 'pending') {
                $order->payment_status = Order::PAYMENT_PENDING;
            } elseif (in_array($transactionStatus, ['deny', 'cancel', 'expire'], true)) {
                $order->payment_status = $transactionStatus === 'expire'
                    ? Order::PAYMENT_EXPIRED
                    : Order::PAYMENT_FAILED;

                if ($order->status === Order::STATUS_PENDING_PAYMENT && $order->cancelled_at === null) {
                    $order->status = Order::STATUS_CANCELLED;
                    $order->cancelled_at = now();

                    foreach ($order->items as $item) {
                        $this->inventoryService->adjustStock(
                            storeId: $order->store_id,
                            variantId: $item->product_variant_id,
                            quantityChange: (int) $item->quantity,
                            type: InventoryMovement::TYPE_CANCELLATION,
                            actor: null,
                            referenceType: Order::class,
                            referenceId: $order->id,
                            notes: "Auto-restored on payment {$transactionStatus} ({$order->order_number})"
                        );
                    }
                }
            } elseif (in_array($transactionStatus, ['refund', 'partial_refund'], true)) {
                $order->payment_status = Order::PAYMENT_REFUNDED;
                $order->status = Order::STATUS_REFUNDED;
            }

            $lockedPayment->save();
            $order->save();

            $this->activityLogger->log(
                action: "payment.{$transactionStatus}",
                storeId: $order->store_id,
                user: null,
                subject: $order,
                metadata: [
                    'midtrans_order_id' => $lockedPayment->midtrans_order_id,
                    'order_number' => $order->order_number,
                    'payment_type' => $lockedPayment->payment_type,
                ],
                actorRole: 'payment_gateway'
            );

            return $lockedPayment->fresh();
        });
    }
}
