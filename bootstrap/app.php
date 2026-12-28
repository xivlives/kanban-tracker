<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use App\Http\Middleware\HandleInertiaRequests;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            HandleInertiaRequests::class,
            \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
        ]);

        // Token (Sanctum) auth for the MeenitsApp integration API.
        $middleware->statefulApi();
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // A 419 means the session expired under a page that stayed open. Inertia and
        // other scripted requests get the raw 419 so the axios interceptor in
        // resources/js/bootstrap.js can refresh the token and replay the request.
        // Anything else — a plain form post, a link — is sent back to the page it came
        // from with a message, instead of Laravel's bare "Page Expired" screen.
        $exceptions->respond(function (Response $response, Throwable $e, Request $request) {
            if ($response->getStatusCode() === 419 && ! $request->hasHeader('X-Inertia') && ! $request->ajax()) {
                return back()->withInput($request->except('password', 'password_confirmation'))
                    ->with('error', 'Your session had expired, so that was not saved. Please try again.');
            }

            return $response;
        });
    })->create();
