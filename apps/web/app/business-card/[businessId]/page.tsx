import {requireAccess} from '../../../src/auth/server';
import {BusinessCard} from '../../../src/business/card';
export default async function Page({params}:{params:Promise<{businessId:string}>}){const {businessId}=await params;await requireAccess(`/business-card/${businessId}`);return <BusinessCard businessId={businessId}/>;}
