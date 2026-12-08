// The name rule for a privileged variable, and the one place it lives. It looks
// at variable names only and never reads a value, so a value cannot reach a log
// or a client bundle through here.
const PRIVILEGED_NAME = /SERVICE_ROLE|SECRET|JWT|DB_URL|DATABASE_URL|POSTGRES/i;

// Vercel may put this name in a function's environment though the project never
// set it, and its values grant no AWS permissions (Vercel's reserved-variables
// page). So on Vercel, and only there, the rule skips this one name, compared
// whole and with its letter case. The caller says whether the app runs on Vercel,
// so this module still reads no environment value.
const VERCEL_EXEMPT_NAME = "AWS_SECRET_ACCESS_KEY";

export function privilegedVariableNames(onVercel = false): string[] {
  return Object.keys(process.env).filter(
    (name) => PRIVILEGED_NAME.test(name) && !(onVercel && name === VERCEL_EXEMPT_NAME),
  );
}
