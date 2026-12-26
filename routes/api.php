<?php

use App\Http\Controllers\Api\AcademyController;

Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function () {
    Route::get('/employees', [AcademyController::class, 'employees']);
    Route::post('/learning-results', [AcademyController::class, 'storeResult']);
});
