import {localProfiles} from './local.ts'
import type {Profiles} from './model.ts'

// Single composition point for the current player's storage adapter.
export const profiles:Profiles=localProfiles(()=>localStorage)
