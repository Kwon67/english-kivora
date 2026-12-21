import { Google_Sans } from 'next/font/google'

/** Google's sign-in button must be set in Google Sans Medium. Nothing else on the site uses it. */
export const googleSans = Google_Sans({ subsets: ['latin'], weight: '500', display: 'swap' })
