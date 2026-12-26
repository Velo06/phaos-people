<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ReferenceDataSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('diplome')->insertOrIgnore([
            ['libelle' => 'Licence / Bachelor'],
            ['libelle' => 'Master / Ingénieur'],
            ['libelle' => 'Doctorat'],
            ['libelle' => 'BACC'],
        ]);

        DB::table('filiere')->insertOrIgnore([
            ['libelle' => 'Informatique et Génie Logiciel'],
            ['libelle' => 'Génie Énergétique & Environnement'],
            ['libelle' => 'Gestion / RH / Administration'],
        ]);

        DB::table('langue')->insertOrIgnore([
            ['libelle' => 'Français'],
            ['libelle' => 'Anglais'],
            ['libelle' => 'Malagasy'],
        ]);

        DB::table('situation_matrimoiniale')->insertOrIgnore([
            ['libelle' => 'Célibataire'],
            ['libelle' => 'Veuf(ve)'],
            ['libelle' => 'Marié(e)'],
            ['libelle' => 'Divorcé(e)'],
        ]);

        DB::table('competence')->insertOrIgnore([
            ['descri' => 'Calcul rapide'],
            ['descri' => 'Gestion de projet'],
            ['descri' => 'Communication'],
        ]);

        DB::table('type_contrat')->insertOrIgnore([
            ['libelle' => 'CDI'],
            ['libelle' => 'CDD'],
            ['libelle' => 'Stage'],
            ['libelle' => 'Alternance'],
            ['libelle' => 'Freelance'],
        ]);
    }
}
