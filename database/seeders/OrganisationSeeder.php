<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class OrganisationSeeder extends Seeder
{
    public function run(): void
    {
        // Départements types pour PHAOS
        DB::table('departement')->insert([
            ['libelle' => 'Direction Générale'],
            ['libelle' => 'Ressources Humaines'],
            ['libelle' => 'Ingénierie & Énergie'],
            ['libelle' => 'Projet'],
        ]);

        // Postes types
        DB::table('poste')->insert([
            ['libelle' => 'Directeur Général'],
            ['libelle' => 'Responsable RH'],
            ['libelle' => 'Ingénieur Consultant'],
            ['libelle' => 'Développeur Full-Stack'],
        ]);

        DB::table('type_absence')->insert([
            ['code' => 'CONGE', 'libelle' => 'Conge'],
            ['code' => 'PERMISSION', 'libelle' => 'Permission'],
            ['code' => 'REGULARISATION', 'libelle' => 'Regularisation'],
        ]);

        DB::table('type_permission')->insert([
            ['code' => 'BANQUE_HEURE', 'id_type_absence' => 2 ,'libelle' => 'Banque d\'heure'],
            ['code' => 'EVENEMENT_FAMILIAL', 'id_type_absence' => 2 ,'libelle' => 'Evenement familial'],
            ['code' => 'MALADIE', 'id_type_absence' => 2 ,'libelle' => 'Maladie'],
        ]);

        DB::table('statut_absence')->insert([
            ['code' => 'EN_ATTENTE', 'libelle' => 'En attente'],
            ['code' => 'VALIDE_MANAGER', 'libelle' => 'Valide par le responsable'],
            ['code' => 'VALIDE_RH', 'libelle' => 'Valide par le RH'],
            ['code' => 'REFUSE', 'libelle' => 'Refuse'],
        ]);
    }
}
