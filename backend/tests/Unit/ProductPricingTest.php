<?php

namespace Tests\Unit;

use App\Models\Product;
use PHPUnit\Framework\TestCase;

class ProductPricingTest extends TestCase
{
    public function test_percentage_discount_calculates_correctly(): void
    {
        $product = new Product([
            'discount_type' => Product::DISCOUNT_PERCENTAGE,
            'discount_value' => 15,
        ]);

        $pricing = $product->resolvePricing(200000);

        $this->assertEquals(170000.0, $pricing['unit_price']);
        $this->assertEquals(30000.0, $pricing['discount_amount']);
    }

    public function test_fixed_discount_never_exceeds_raw_price(): void
    {
        $product = new Product([
            'discount_type' => Product::DISCOUNT_FIXED,
            'discount_value' => 500000,
        ]);

        $pricing = $product->resolvePricing(100000);

        $this->assertEquals(0.0, $pricing['unit_price']);
        $this->assertEquals(100000.0, $pricing['discount_amount']);
    }
}
