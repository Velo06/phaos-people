<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class SoldeCongeSeeder extends Seeder
{
    public function run(): void
    {
        $personnelIds = DB::table('personnel')->orderBy('id')->pluck('id')->values();

        if ($personnelIds->isEmpty()) {
            return;
        }

        $scenarios2026 = [
            ['solde_acquis' => 22.50, 'solde_pris' => 5.00,  'reliquat_precedent' => 3.00], // Restant : 20.50 j
            ['solde_acquis' => 15.00, 'solde_pris' => 13.50, 'reliquat_precedent' => 0.00], // Restant : 1.50 j (test solde faible)
            ['solde_acquis' => 25.00, 'solde_pris' => 8.00,  'reliquat_precedent' => 5.50], // Restant : 22.50 j
            ['solde_acquis' => 7.50,  'solde_pris' => 7.50,  'reliquat_precedent' => 0.00], // Restant : 0.00 j (test solde épuisé)
            ['solde_acquis' => 10.00, 'solde_pris' => 2.00,  'reliquat_precedent' => 1.50], // Restant : 9.50 j
        ];

        foreach ($personnelIds as $index => $idPersonnel) {
            $scenario = $scenarios2026[$index % count($scenarios2026)];

            DB::table('solde_conge')->upsert(
                [
                    [
                        'id_personnel' => $idPersonnel,
                        'annee' => 2026,
                        'solde_acquis' => $scenario['solde_acquis'],
                        'solde_pris' => $scenario['solde_pris'],
                        'reliquat_precedent' => $scenario['reliquat_precedent'],
                    ],
                    [
                        'id_personnel' => $idPersonnel,
                        'annee' => 2025,
                        'solde_acquis' => 24.00,
                        'solde_pris' => 20.00,
                        'reliquat_precedent' => 0.00,
                    ],
                ],
                ['id_personnel', 'annee'],
                ['solde_acquis', 'solde_pris', 'reliquat_precedent']
            );
        }
    }
}
