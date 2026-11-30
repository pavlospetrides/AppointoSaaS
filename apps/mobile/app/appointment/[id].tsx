import { useLocalSearchParams } from 'expo-router';
import { AppointmentDetail } from '../../src/features/customer';
import { previewAppointments } from '@rantelio/preview';
export function generateStaticParams() { return previewAppointments.map(a => ({ id:a.id })); }
export default function Page() { const { id } = useLocalSearchParams<{ id:string }>(); return <AppointmentDetail id={id} />; }
