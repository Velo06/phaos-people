<?php

namespace App\Http\Middleware;

use App\Models\CircuitValidation;
use App\Models\Personnel;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();

        if ($user) {
            $user->loadMissing(['role', 'personnel']);
        }

        $roleCode = strtoupper(trim((string) ($user?->role?->code ?? '')));

        return array_merge(parent::share($request), [
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'login' => $user->login,
                    'id_role' => $user->id_role,
                    'role_code' => $roleCode,
                    'id_personnel' => $user->id_personnel,
                    'role' => $user->role ? $user->role->libelle : 'Collaborateur',
                    'personnel' => $user->personnel ? [
                        'nom' => $user->personnel->nom,
                        'prenom' => $user->personnel->prenom,
                        'email_pro' => $user->personnel->email_pro,
                    ] : null,
                ] : null,
            ],
            'peutValiderAbsences' => fn () => $user && $user->id_role
                ? CircuitValidation::where('circuit', 'ABSENCE')
                    ->where('est_actif', true)
                    ->where('id_role_responsable', $user->id_role)
                    ->exists()
                : false,
            'est_rh' => in_array($roleCode, ['RH', 'RESSOURCES_HUMAINES'], true),
            'est_chef_hierarchique' => fn () => ($user && $user->id_personnel)
                ? Personnel::where('id_chef_hierarchique', (int) $user->id_personnel)->exists()
                : false,
            'est_direction' => in_array($roleCode, ['DIRECTION', 'DG', 'ADMIN', 'ADMINISTRATEUR'], true),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ]);
    }
}
