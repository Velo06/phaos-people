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
            ['libelle' => 'Administration et support', 'department_code' => 'DEP-ADM'],
            ['libelle' => 'Pole business et stratégie', 'department_code' => 'DEP-BIZ'],
            ['libelle' => 'Pole Projets', 'department_code' => 'DEP-PRO'],
            ['libelle' => 'Pole technique et bureau d\'études', 'department_code' => 'DEP-BE'],
        ]);

        // Postes types
        DB::table('poste')->insert([
            ['libelle' => 'Directeur Général'],
            ['libelle' => 'Directeur Général Adjoint'],
            ['libelle' => 'Commercial'],
            ['libelle' => 'Assistant administratif'],
            ['libelle' => 'Assistant financier'],
            ['libelle' => 'Chef de projet'],
            ['libelle' => 'Ingénieur énergetique'],
            ['libelle' => 'Sociologue'],
            ['libelle' => 'Informaticien'],
            ['libelle' => 'Anthropologue'],
            ['libelle' => 'Économiste'],
            ['libelle' => 'Environnementaliste'],
            ['libelle' => 'Responsable RH'],
        ]);

        DB::table('type_absence')->insert([
            ['code' => 'CONGE', 'libelle' => 'Congé'],
            ['code' => 'PERMISSION', 'libelle' => 'Permission'],
            ['code' => 'REGULARISATION', 'libelle' => 'Régularisation'],
        ]);

        DB::table('type_permission')->insert([
            ['code' => 'BANQUE_HEURE', 'id_type_absence' => 2 ,'libelle' => 'Banque d\'heure'],
            ['code' => 'EVENEMENT_FAMILIAL', 'id_type_absence' => 2 ,'libelle' => 'Droit familial'],
            ['code' => 'MALADIE', 'id_type_absence' => 2 ,'libelle' => 'Repos maladie'],
            ['code' => 'DEMENAGEMENT', 'id_type_absence' => 2 ,'libelle' => 'Déménagement'],
            ['code' => 'AUTRE', 'id_type_absence' => 2 ,'libelle' => 'Autre'],
        ]);

        DB::table('statut_absence')->insert([
            ['code' => 'EN_ATTENTE', 'libelle' => 'En attente'],
            ['code' => 'EN_COURS', 'libelle' => 'En cours de validation'],
            ['code' => 'VALIDE', 'libelle' => 'Valide par le RH'],
            ['code' => 'REFUSE', 'libelle' => 'Refuse'],
        ]);

        DB::table('circuit_validation')->insert([
            ['circuit' => 'ABSENCE', 'libelle' => 'Validation Supérieur Hiérarchique', 'id_role_responsable' => 4, 'ordre' => 1],
            ['circuit' => 'ABSENCE', 'libelle' => 'Validation RH', 'id_role_responsable' => 2, 'ordre' => 2],
            ['circuit' => 'ABSENCE', 'libelle' => 'Validation Direction', 'id_role_responsable' => 3, 'ordre' => 3],
        ]);
    }
}
