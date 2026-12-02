<?php

namespace Tests\Feature;

use App\Models\ProductImage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductImageLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_cannot_have_more_than_eight_uploaded_images(): void
    {
        Storage::fake('public');

        $owner = User::factory()->create();
        $token = $owner->createToken('owner')->plainTextToken;
        $store = $this->withToken($token)->postJson('/api/v1/auth/stores', [
            'name' => 'Image Limit Store',
        ])->assertCreated()->json('data');
        $product = $this->withToken($token)->postJson("/api/v1/stores/{$store['slug']}/products", [
            'name' => 'Image Limited Product',
            'base_price' => 1000,
            'sku' => 'IMAGE-LIMIT-1',
            'stock' => 2,
        ])->assertCreated()->json('data');

        for ($index = 1; $index <= 8; $index++) {
            $this->withToken($token)
                ->post("/api/v1/stores/{$store['slug']}/products/{$product['id']}/images", [
                    'image' => UploadedFile::fake()->image("product-{$index}.jpg"),
                ], ['Accept' => 'application/json'])
                ->assertCreated();
        }

        $this->withToken($token)
            ->post("/api/v1/stores/{$store['slug']}/products/{$product['id']}/images", [
                'image' => UploadedFile::fake()->image('product-9.jpg'),
            ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('image');

        $this->assertSame(8, ProductImage::where('product_id', $product['id'])->count());
    }
}
