<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\MidtransService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class MidtransWebhookController extends Controller
{
    public function __construct(private readonly MidtransService $midtransService) {}

    public function handle(Request $request): JsonResponse
    {
        $payload = $request->all();

        try {
            $payment = $this->midtransService->handleNotification($payload);

            return ApiResponse::success([
                'midtrans_order_id' => $payment->midtrans_order_id,
                'transaction_status' => $payment->transaction_status,
                'store_id' => $payment->store_id,
                'order_id' => $payment->order_id,
            ], 'Notification processed.');
        } catch (RuntimeException $e) {
            $status = str_contains($e->getMessage(), 'signature') ? 403 : 422;

            return ApiResponse::error($e->getMessage(), $status);
        }
    }
}
