import ShiftSwapMarketplace from '../components/shiftSwap/ShiftSwapMarketplace';

// NOTE: no frontend auth/session context exists yet (Clerk isn't wired into
// the client), so there's no "current employee" to pass in — the Claim
// button falls back to a disabled "Sign in to claim shifts" state and
// MySwapRequests (which needs a known employeeId) isn't mounted here yet.
export function ShiftSwapPage() {
  return <ShiftSwapMarketplace />;
}

export default ShiftSwapPage;
