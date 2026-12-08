export function errorMessage(error) {
  const messages = {
    'auth/invalid-credential': 'Check your email and password and try again.',
    'auth/email-already-in-use': 'An account already exists for this email.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/network-request-failed': 'Could not reach Firebase Authentication. Check your connection and setup.',
    'auth/operation-not-allowed': 'Enable email and password sign-in in Firebase Authentication.',
    'auth/weak-password': 'Choose a password with at least six characters.',
    'permission-denied': 'Your account does not have permission to make this change.',
    'unavailable': 'Firestore is unavailable. Check your connection and try again.'
  }
  return messages[error.code] ?? error.message ?? 'Something went wrong. Try again.'
}
