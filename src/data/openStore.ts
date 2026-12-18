import { isConfigured } from './firebase'
import { createFirestoreGroupStore } from './firestoreGroupStore'
import type { GroupStore } from './GroupStore'

/** Los datos de la app, o null si se compiló sin decirle a qué proyecto hablar. */
export function openStore(): GroupStore | null {
  return isConfigured ? createFirestoreGroupStore() : null
}
