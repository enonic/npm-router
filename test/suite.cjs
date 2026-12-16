// Shared by Node, Nashorn and GraalJS. Keep this file ES5.
module.exports = function run(newRouter) {
    var count = 0;
    function check(actual, expected, label) {
        if (actual !== expected) {
            throw new Error(label + ': expected ' + expected + ', got ' + actual);
        }
        count++;
    }
    function request(method, path, context) {
        return { method: method, rawPath: (context || '') + path, contextPath: context || '' };
    }
    function ok(req) { return { status: 200, body: req.pathParams }; }
    function result(status) { return function () { return { status: status }; }; }

    var router = newRouter();
    router.get('', result(201));
    router.get('/match', result(202));
    router.get('/match/', result(203));
    router.get('/both/?', result(204));
    router.get('/persons/{id}', ok);
    router.get('/a{path:/test1|/test2}', ok);
    router.get('/match/everything/{path:.+}', ok);
    check(router.dispatch(request('get', '', '/root()')).status, 201, 'empty relative path');
    check(router.dispatch(request('GET', '/')).status, 404, 'empty is distinct from slash');
    check(router.dispatch(request('GET', '/match')).status, 202, 'exact');
    check(router.dispatch(request('GET', '/match/')).status, 203, 'trailing slash');
    check(router.dispatch(request('GET', '/both')).status, 204, 'optional slash omitted');
    check(router.dispatch(request('GET', '/both/')).status, 204, 'optional slash included');
    check(router.dispatch(request('GET', '/Match')).status, 404, 'case sensitive path');
    check(router.dispatch(request('POST', '/match')).status, 405, 'wrong method');
    check(router.dispatch(request('POST', '/match')).headers.Allow, 'GET, HEAD', 'allowed methods');
    check(router.dispatch(request('POST', '/nothing')).status, 404, 'unknown path for any method');
    check(router.dispatch(request('GET', '/a/test2')).body.path, '/test2', 'embedded alternation');
    check(router.dispatch(request('GET', '/match/everything/a/b/')).body.path, 'a/b/', 'tail');
    check(router.dispatch(request('GET', '/match/everything/')).status, 404, 'nonempty tail');
    check(router.dispatch(request('GET', '/persons/')).status, 404, 'empty parameter');
    check(router.dispatch(request('GET', '/persons/a/b')).status, 404, 'no partial match');
    var req = request('GET', '/persons/a%2Fb', '/api/foo.bar:people(1)');
    req.path = '/persons/a/b';
    check(router.dispatch(req).body.id, 'a%2Fb', 'raw path with literal context');
    check(req.pathParams.id, 'a%2Fb', 'original request enriched');
    req.contextPath = '/api/foo.bar:people(2)';
    check(router.dispatch(req).status, 404, 'wrong context');
    check(router.dispatch({ method: 'GET', rawPath: '/match' }).status, 202, 'no context');

    router = newRouter();
    var paths = ['/static', '/static/{path:.*}'];
    router.get(paths, ok);
    router.patch(paths, ok);
    ['GET', 'PATCH', 'HEAD'].forEach(function (method) {
        check(router.dispatch(request(method, '/static')).body.path, undefined, method + ' no tail');
        check(router.dispatch(request(method, '/static/')).body.path, '', method + ' empty tail');
        check(router.dispatch(request(method, '/static/b/c')).body.path, 'b/c', method + ' nested tail');
    });
    router.head('/static', result(205));
    check(router.dispatch(request('HEAD', '/static')).status, 205, 'explicit HEAD wins over GET');
    router.get('/fallback', function (r) { return { body: r.method }; });
    check(router.dispatch(request('HEAD', '/fallback')).body, 'HEAD', 'HEAD method preserved');
    router.route('oPtIoNs', '/static', result(206));
    check(router.dispatch(request('OPTIONS', '/static')).status, 206, 'custom method');
    router.all('/any', result(207));
    router.post('/any', result(208));
    check(router.dispatch(request('post', '/any')).status, 207, 'first match wins');
    ['post', 'put', 'delete'].forEach(function (method) {
        router[method]('/write', result(201));
        check(router.dispatch(request(method, '/write')).status, 201, method);
    });

    router = newRouter();
    var trace = '';
    router.filter(function (r, next) {
        trace += 'a';
        var res = next(r);
        trace += 'd';
        res.headers = { marker: 'filtered' };
        return res;
    });
    router.filter(function (r, next) {
        trace += 'b';
        if (r.method === 'OPTIONS') return { status: 204 };
        var res = next(request(r.method, '/forward/' + r.rawPath.slice(1)));
        trace += 'c';
        return res;
    });
    router.get('/forward/{id}', function (r) {
        trace += 'x';
        return ok(r);
    });
    check(router.dispatch(request('GET', '/abc')).body.id, 'abc', 'replacement request');
    check(trace, 'abxcd', 'filter nesting');
    trace = '';
    check(router.dispatch(request('OPTIONS', '/abc')).status, 204, 'short circuit');
    check(trace, 'abd', 'outer filter runs on short circuit');
    check(router.dispatch(request('PUT', '/abc')).headers.marker, 'filtered', 'filtered 404');

    router = newRouter();
    var registered = false;
    router.filter(function (r, next) {
        if (!registered) {
            registered = true;
            router.filter(result(403));
        }
        return next(r);
    });
    router.get('/items', ok);
    check(router.dispatch(request('GET', '/items')).status, 200, 'current dispatch keeps its original filters');
    check(router.dispatch(request('GET', '/items')).status, 403, 'next dispatch includes the added filter');

    router = newRouter();
    router.get('/{year:[0-9]{4}}/{slug:[a-z]+}/{id}', ok);
    var params = router.dispatch(request('GET', '/2026/news/42')).body;
    check(params.year, '2026', 'nested quantifier');
    check(params.slug, 'news', 'second constraint');
    check(params.id, '42', 'third parameter');
    check(router.dispatch(request('GET', '/26/news/42')).status, 404, 'constraint failed');
    router.get('/(a|b)/{name:(abc|def)}/{id}', ok);
    check(router.dispatch(request('GET', '/b/def/1')).body.id, '1', 'nested capture indexes');
    router.get('/literal/\\{id\\}/{value:[^}]+}', ok);
    check(router.dispatch(request('GET', '/literal/{id}/value')).body.value, 'value', 'escapes and class');
    router.get('/special/{__proto__}', ok);
    check(router.dispatch(request('GET', '/special/property')).body.__proto__, 'property', 'own parameter');
    var failed = false;
    try { router.get('/{id:[0-9]+', ok); } catch (err) { failed = err instanceof SyntaxError; }
    check(failed, true, 'unclosed constraint fails at registration');
    router = newRouter();
    failed = false;
    try { router.get(['/first', '/(?<group>a)'], ok); } catch (err) { failed = err instanceof SyntaxError; }
    check(failed, true, 'reject nonportable named groups');
    check(router.dispatch(request('GET', '/first')).status, 404, 'failed list adds no routes');
    router.get('/items/{id}', ok);
    var first = router.dispatch(request('GET', '/items/a')).body;
    check(router.dispatch(request('GET', '/items/b')).body.id, 'b', 'second dispatch');
    check(first.id, 'a', 'parameters isolated by request');
    return count;
};
