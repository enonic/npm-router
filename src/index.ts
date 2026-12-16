import type { Request, Response } from '@enonic-types/core';
import { compile } from './pattern';

export type Pattern = string | readonly string[];

type ParamName<Token extends string> =
    Token extends `${infer Name}:${string}` ? Name :
    Token extends `${number}` | `${number},${string}` ? never : Token;

type Names<S extends string> =
    string extends S ? string :
    S extends `${string}{${infer Param}}${infer Rest}` ? ParamName<Param> | Names<Rest> : never;

// A pattern list or a regex with optional branches can omit a parameter.
type PathParams<P extends Pattern> =
    P extends readonly string[] ? Partial<Record<Names<P[number]>, string>> :
    P extends string ? (
        string extends P ? Record<string, string | undefined> :
        P extends `${string}${'(' | '|' | '}?' | '}*'}${string}` ? Partial<Record<Names<P>, string>> :
        Record<Names<P>, string>
    ) : never;

export type RouterRequest<P extends Pattern = string> = Request & { pathParams: PathParams<P> };
export type RouteHandler<P extends Pattern = string> = (req: RouterRequest<P>) => Response;
export type Filter = (req: Request, next: (req: Request) => Response) => Response;

type Register = <const P extends Pattern>(pattern: P, handler: RouteHandler<P>) => void;

export interface Router {
    /** Register a method or '*' for any method. First match wins. */
    route<const P extends Pattern>(method: string, pattern: P, handler: RouteHandler<P>): void;
    get: Register;
    post: Register;
    put: Register;
    delete: Register;
    patch: Register;
    head: Register;
    all: Register;
    /** Wrap dispatch in registration order. Return without calling next to stop. */
    filter(filter: Filter): void;
    /** Match the raw path relative to contextPath, falling back from HEAD to GET. */
    dispatch(req: Request): Response;
}

interface Route {
    method: string;
    match: ReturnType<typeof compile>;
    handler: RouteHandler;
}

export default function newRouter(): Router {
    const routes: Route[] = [];
    const filters: Filter[] = [];

    function route<const P extends Pattern>(method: string, pattern: P, handler: RouteHandler<P>): void {
        const patterns: readonly string[] = typeof pattern === 'string' ? [pattern] : pattern;
        // Compile the whole list before registering any of its routes.
        const matchers = patterns.map(compile);
        for (const match of matchers) {
            // Each matcher and handler share P, erased when stored in the route table.
            routes.push({ method: method.toUpperCase(), match, handler: handler as RouteHandler });
        }
    }

    function register(method: string): Register {
        return (pattern, handler) => route(method, pattern, handler);
    }

    function handle(req: Request): Response {
        const context = req.contextPath || '';
        if (req.rawPath.indexOf(context) !== 0) return { status: 404 };
        const path = req.rawPath.slice(context.length);
        const method = req.method.toUpperCase();
        for (const candidate of method === 'HEAD' ? ['HEAD', 'GET'] : [method]) {
            for (const entry of routes) {
                if (entry.method !== '*' && entry.method !== candidate) continue;
                const params = entry.match(path);
                if (params) {
                    const matched = req as RouterRequest;
                    matched.pathParams = params;
                    return entry.handler(matched);
                }
            }
        }
        const allow: string[] = [];
        for (const entry of routes) {
            if (allow.indexOf(entry.method) < 0 && entry.match(path)) allow.push(entry.method);
        }
        if (!allow.length) return { status: 404 };
        if (allow.indexOf('GET') >= 0 && allow.indexOf('HEAD') < 0) allow.push('HEAD');
        return { status: 405, headers: { Allow: allow.join(', ') } };
    }

    function dispatch(req: Request, index: number, filterCount: number): Response {
        if (index === filterCount) return handle(req);
        const filter = filters[index];
        return filter(req, nextReq => dispatch(nextReq, index + 1, filterCount));
    }

    return {
        route,
        get: register('GET'),
        post: register('POST'),
        put: register('PUT'),
        delete: register('DELETE'),
        patch: register('PATCH'),
        head: register('HEAD'),
        all: register('*'),
        filter(filter) { filters.push(filter); },
        dispatch(req) { return dispatch(req, 0, filters.length); }
    };
}
