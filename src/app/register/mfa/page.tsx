import AuthShell from '@/components/auth/AuthShell'
import MFAVerification from '@/features/auth/components/MFAVerification'
export default function P() { return <AuthShell eyebrow="Acesso seguro" title="Verifique seu acesso" description="Digite o código do seu aplicativo autenticador."><MFAVerification factorId="x" destination="/home" /></AuthShell> }
