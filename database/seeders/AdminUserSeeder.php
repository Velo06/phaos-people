<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Récupérer l'ID du rôle "Administrateur Système" ou "RH"
        // $roleId = DB::table('role')->where('libelle', 'Direction')->value('id');
        $departementId = DB::table('departement')->where('libelle', 'Administration et support')->value('id');
        $posteId = DB::table('poste')->where('libelle', 'Responsable RH')->value('id');

        // 2. Créer le profil personnel de l'admin
        // $personnelId = DB::table('personnel')->insertGetId([
        //     'nom' => 'Admin',
        //     'prenom' => 'PHAOS',
        //     'matricule' => 'PHAOS-0001',
        //     'email_pro' => 'rh@phaos.mg',
        //     'statut' => 'actif',
        //     'id_departement' => $departementId,
        //     'id_poste_actuel' => $posteId,
        //     'date_entree' => now(),
        // ]);

        // // 3. Créer le compte utilisateur associé (pour l'authentification)
        // DB::table('utilisateur')->insert([
        //     'id_personnel' => $personnelId,
        //     'id_role' => $roleId,
        //     'login' => 'admin.phaos',
        //     'mdp' => Hash::make('Password123!'), // Mot de passe par défaut modifiable
        //     'date_validation' => now(),
        // ]);

        $role = DB::Table('role')->where('libelle', 'RH')->value('id');
        $personnel = DB::table('personnel')->insertGetId([
            'nom' => 'RH',
            'prenom' => 'PHAOS',
            'matricule' => 'PHAOS-0002',
            'email_pro' => 'rh@phaos.mg',
            'statut' => 'actif',
            'id_departement' => $departementId,
            'id_poste_actuel' => $posteId,
            'date_entree' => now(),
        ]);
        DB::table('utilisateur')->insert([
            'id_personnel' => $personnel,
            'id_role' => $role,
            'login' => 'RH.phaos',
            'mdp' => Hash::make('Motdepasse123!'), // Mot de passe par défaut modifiable
            'date_validation' => now(),
        ]);

        // $r = DB::Table('role')->where('libelle', 'Chef Hiérarchique')->value('id');
        // $personnel = DB::table('personnel')->insertGetId([
        //     'nom' => 'ChefH.',
        //     'prenom' => 'PHAOS',
        //     'matricule' => 'PHAOS-0003',
        //     'email_pro' => 'chef@phaos.mg',
        //     'statut' => 'actif',
        //     'id_departement' => $departementId,
        //     'id_poste_actuel' => $posteId,
        //     'date_entree' => now(),
        // ]);
        // DB::table('utilisateur')->insert([
        //     'id_personnel' => $personnel,
        //     'id_role' => $r,
        //     'login' => 'ChefH.phaos',
        //     'mdp' => Hash::make('MdpCHEF123!'), // Mot de passe par défaut modifiable
        //     'date_validation' => now(),
        // ]);

        // $rl = DB::Table('role')->where('libelle', 'Administrateur Système')->value('id');
        // $personnel = DB::table('personnel')->insertGetId([
        //     'nom' => 'Admin Sys',
        //     'prenom' => 'PHAOS',
        //     'matricule' => 'PHAOS-0004',
        //     'email_pro' => 'sys@phaos.mg',
        //     'statut' => 'actif',
        //     'id_departement' => $departementId,
        //     'id_poste_actuel' => $posteId,
        //     'date_entree' => now(),
        // ]);
        // DB::table('utilisateur')->insert([
        //     'id_personnel' => $personnel,
        //     'id_role' => $rl,
        //     'login' => 'adminSys.phaos',
        //     'mdp' => Hash::make('AdminSys123!'), // Mot de passe par défaut modifiable
        //     'date_validation' => now(),
        // ]);
    }
}
