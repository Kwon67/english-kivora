/* eslint-disable */
// @ts-nocheck
import { cookies } from 'next/headers'
import { fakeClient } from './fake'
let last = ''
export async function createClient(_?: any): Promise<any> { last = (await cookies()).get('tela')?.value ?? ''; return fakeClient(last) }
export function createAdminClient(): any { return fakeClient(last) }
