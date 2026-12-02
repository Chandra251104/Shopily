<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use BelongsToStore, HasFactory, SoftDeletes;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_ARCHIVED = 'archived';

    public const DISCOUNT_NONE = 'none';

    public const DISCOUNT_PERCENTAGE = 'percentage';

    public const DISCOUNT_FIXED = 'fixed';

    protected $fillable = [
        'store_id',
        'category_id',
        'name',
        'slug',
        'description',
        'status',
        'base_price',
        'discount_type',
        'discount_value',
        'has_variants',
    ];

    protected function casts(): array
    {
        return [
            'base_price' => 'decimal:2',
            'discount_value' => 'decimal:2',
            'has_variants' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }

    /**
     * Calculate discounted unit price and discount amount from a base/variant price.
     *
     * @return array{unit_price: float, discount_amount: float}
     */
    public function resolvePricing(float $rawPrice): array
    {
        $discount = 0.0;

        if ($this->discount_type === self::DISCOUNT_PERCENTAGE) {
            $pct = min(max((float) $this->discount_value, 0.0), 100.0);
            $discount = round($rawPrice * ($pct / 100), 2);
        } elseif ($this->discount_type === self::DISCOUNT_FIXED) {
            $discount = min(max((float) $this->discount_value, 0.0), $rawPrice);
        }

        return [
            'unit_price' => round(max(0.0, $rawPrice - $discount), 2),
            'discount_amount' => $discount,
        ];
    }
}
