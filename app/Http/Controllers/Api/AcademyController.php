<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AcademyController extends Controller
{
    public function employees(Request $request)
    {
        abort_unless($request->user()->tokenCan('academy:read'), 403);
        $status = $request->query('status', 'active'); // active | inactive | all

        $rows = DB::table('personnel as p')
            ->leftJoin('departement as d', 'd.id', '=', 'p.id_departement') // adapter le nom
            ->select('p.matricule', 'p.prenom', 'p.nom', 'p.email_pro', 'p.statut', 'p.date_entree', 'd.department_code')
            ->whereNotNull('p.email_pro')
            ->whereNotIn('p.matricule', ['PHAOS-0001', 'PHAOS-0002', 'PHAOS-0003', 'PHAOS-0004']) // comptes d'administration
            ->get()
            ->map(fn ($r) => [
                'id' => $r->matricule,
                'first_name' => $r->prenom,
                'last_name' => $r->nom,
                'work_email' => $r->email_pro,
                'department_code' => $r->department_code ?? null,
                'status' => $r->statut === 'actif' ? 'active' : 'inactive',
                'start_date' => $r->date_entree,
            ])
            ->filter(fn ($e) => $status === 'all' || $e['status'] === $status)
            ->values();

        return response()->json(['data' => $rows]);
    }

    public function storeResult(Request $request)
    {
        abort_unless($request->user()->tokenCan('academy:write'), 403);

        $data = $request->validate([
            'employee_id' => 'required|string|exists:personnel,matricule',
            'course_code' => 'required|string|max:100',
            'course_title' => 'required|string|max:255',
            'status' => 'required|in:not_started,in_progress,passed,failed',
            'progress_percent' => 'nullable|numeric|between:0,100',
            'grade' => 'nullable|numeric',
            'grade_max' => 'nullable|numeric',
            'completed_at' => 'nullable|date',
        ]);

        DB::table('resultats_formation')->updateOrInsert(
            ['employee_id' => $data['employee_id'], 'course_code' => $data['course_code']],
            $data + ['updated_at' => now()]
        );

        return response()->json(['ok' => true]);
    }
}
