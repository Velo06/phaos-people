<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('role')->insert([
            ['libelle' => 'Administrateur Système', 'code' => 'ADMIN_SYS'],
            ['libelle' => 'RH', 'code' => 'RH'],
            ['libelle' => 'Direction', 'code' => 'DG'],
            ['libelle' => 'Chef Hiérarchique', 'code' => 'MANAGER'],
            ['libelle' => 'Collaborateur', 'code' => 'COLLAB'],
        ]);
    }
}
