// Deathloom fork (new-player mode, first cut, 22 Dec 2026): Learning mode, shared by the
// Orbhoarder window (tab order, opening tab), Learn's switch, Settings and the setup guide.
// Follows changes made in another window.
import { shallowRef } from 'vue'
import { LEARNING_KEY, fromExperience, loadLearning, saveLearning, type Experience, type LearningState } from './learning-mode'

export const learningState = shallowRef<LearningState>(loadLearning())
window.addEventListener('storage', (e) => { if (e.key === LEARNING_KEY) learningState.value = loadLearning() })

export function setLearningOn (on: boolean) {
  const next = { ...learningState.value, on }
  saveLearning(next)
  learningState.value = next
}
export function setExperience (experience: Experience) {
  const next = fromExperience(experience)
  saveLearning(next)
  learningState.value = next
}
