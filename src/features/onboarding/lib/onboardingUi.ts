import styles from '../components/Onboarding.module.css'

/*
 * Onboarding wizard classes. The wizard renders inside `.gm.gm-onboarding` (see OnboardingShell), so these
 * map to the minimal Granola system in granola-minimal.css. Selection state is read from aria-pressed.
 */
export const onboardingPrimaryButton = 'g-pill'
export const onboardingSecondaryButton = 'g-pill g-pill--ghost'
export const onboardingMethodOptionClass = 'gm-ob-option'
export const onboardingInterestChip = (selected: boolean) => `gm-ob-chip${selected ? ' is-selected' : ''}`
export const onboardingGoalOptionClass = (selected: boolean) => `gm-ob-goal${selected ? ' is-selected' : ''}`
export const onboardingGoalLabelClass = 'gm-ob-goal-label'
export const onboardingPackMetaPill = 'gm-ob-tag'
export const onboardingPackSuggestOption = (selected: boolean) => `gm-ob-pick${selected ? ' is-selected' : ''}`
export const onboardingActionRow = 'gm-ob-actions'
export const onboardingPackSkeletonBlock = 'gm-skeleton'

export const onboardingPlacementPromptClass = 'gm-ob-prompt'
export const onboardingPlacementContextClass = 'gm-ob-text'
export const onboardingPlacementOptionClass = (selected: boolean) => `gm-ob-answer${selected ? ' is-selected' : ''}`
export const onboardingPlacementOptionTextClass = 'gm-ob-answer-text'
export const onboardingPlacementResultCard = 'gm-ob-result'

/* The welcome banner on /home keeps its own landing pills. */
export const homeWelcomePrimaryButton = `${styles.primary} w-full min-h-11 touch-manipulation sm:w-auto sm:min-h-0`
export const homeWelcomeSecondaryButton = `${styles.secondary} w-full min-h-11 touch-manipulation sm:w-auto sm:min-h-0`
