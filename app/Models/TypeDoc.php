<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TypeDoc extends Model
{
    protected $table = 'type_docs';
    public $timestamps = false;
    protected $fillable =[
        'titre',
        'description'
    ];

    public function docOnboarding(): HasMany
    {
        return $this->hasMany(DocumentOnboarding::class, 'id_type');
    }
}
