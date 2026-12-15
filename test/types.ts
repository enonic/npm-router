import newRouter, { Filter, Pattern, RouteHandler, Router, RouterRequest } from '..';
import type { Request, Response } from '@enonic-types/core';

const router: Router = newRouter();
const filter: Filter = (req, next) => next(req);
router.filter(filter);
router.get('/customers/{customerId}/orders/{orderId:[0-9]{2,4}}', req => {
    const customer: string = req.pathParams.customerId;
    const order: string = req.pathParams.orderId;
    // @ts-expect-error Unknown parameter
    req.pathParams.id;
    return { body: customer + order };
});
router.patch(['/static', '/static/{path:.*}'], req => {
    // @ts-expect-error The first path does not include a parameter
    const path: string = req.pathParams.path;
    // @ts-expect-error Misspelled
    req.pathParams.pth;
    return { body: req.pathParams.path || '' };
});
declare const runtimePattern: string;
router.route('OPTIONS', runtimePattern, req => {
    // @ts-expect-error Dynamic paths have no guaranteed parameters
    const id: string = req.pathParams.id;
    return { status: 204 };
});
const handler: RouteHandler = (req: RouterRequest) => ({ body: req.pathParams.id || '' });
const paths: Pattern = ['/notes', '/notes/{id}'];
router.get(paths, handler);
router.delete('/{id}', handler);
declare const req: Request;
const res: Response = router.dispatch(req);
