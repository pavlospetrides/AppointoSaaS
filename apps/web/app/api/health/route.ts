import {healthResponse} from '../../../src/operations/health';
export const dynamic='force-dynamic';
export function GET(){return healthResponse(process.env);}
