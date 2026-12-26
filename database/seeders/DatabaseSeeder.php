<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            RoleSeeder::class,
            OrganisationSeeder::class,
            AdminUserSeeder::class,
            ReferenceDataSeeder::class,
            // DossierDocumentSeeder::class,
            // SoldeCongeSeeder::class,
        ]);
    }
}
