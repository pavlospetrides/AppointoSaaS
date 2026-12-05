/** Explicit bilingual labels for the reviewed privacy workflow on web and native. */
export const privacyLabels={
 data_access:'Data access / Πρόσβαση',export:'JSON export / Εξαγωγή JSON',deletion:'Account deletion / Διαγραφή λογαριασμού',
 received:'Received / Παραλήφθηκε',reviewing:'Under review / Υπό έλεγχο',approved:'Approved / Εγκρίθηκε',executing:'Executing; retry may be required / Εκτελείται· ενδέχεται να απαιτηθεί επανάληψη',completed:'Completed / Ολοκληρώθηκε',refused:'Refused / Απορρίφθηκε',blocked:'Blocked; review the reason / Σε αναμονή· δείτε την αιτιολογία',
} as const;
const privacyErrors:Record<string,string>={
 RECENT_AUTH_REQUIRED:'RECENT_AUTH_REQUIRED — Sign in again / Συνδεθείτε ξανά',
 DELETION_BLOCKED:'DELETION_BLOCKED — Resolve active bookings or business responsibilities before retrying / Επιλύστε ενεργές κρατήσεις ή επαγγελματικές υποχρεώσεις πριν από νέα προσπάθεια',
 EXPORT_LIMIT:'EXPORT_LIMIT — Export exceeds the download limit; contact support / Η εξαγωγή υπερβαίνει το όριο λήψης· επικοινωνήστε με την υποστήριξη',
 EXPORT_EXPIRED:'EXPORT_EXPIRED — Request a new reviewed export / Ζητήστε νέα εγκεκριμένη εξαγωγή',
 FORBIDDEN:'FORBIDDEN — Sign in with an authorized account / Συνδεθείτε με εξουσιοδοτημένο λογαριασμό',
 STALE_STATE:'STALE_STATE — Refresh and review the current request / Ανανεώστε και ελέγξτε την τρέχουσα κατάσταση',
 POLICY_VIOLATION:'POLICY_VIOLATION — Review the request and its current state / Ελέγξτε το αίτημα και την τρέχουσα κατάστασή του',
 RATE_LIMITED:'RATE_LIMITED — Wait before retrying / Περιμένετε πριν από νέα προσπάθεια',
 PRIVACY_UNAVAILABLE:'Privacy service unavailable; retry the same request / Η υπηρεσία απορρήτου δεν είναι διαθέσιμη· επαναλάβετε το ίδιο αίτημα',
};
export function privacyMessage(code:string){return privacyErrors[code]??privacyErrors.PRIVACY_UNAVAILABLE;}
