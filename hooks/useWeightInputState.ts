import { useState } from 'react';
import {
  normalizeOunceInput,
  toGramsFromOunceInput,
  toOunceInputText,
} from '@/model/weight/WeightConversion';
import { isImperialWeight } from '@/model/weight/WeightUnitRegistry';

interface Params {
  // 편집 모델이 들고 있는 그램 문자열. 저장은 늘 이 값이다.
  grams: string;
  onChangeGrams: (grams: string) => void;
}

interface OunceDraft {
  // 사용자가 친 글자 그대로 — `3.`이 `3`으로 바뀌지 않게 한다.
  text: string;
  // 이 글자로 모델에 넣은 그램. 모델 값과 다르면 버려진 초안이다.
  grams: string;
  // 입력을 시작하기 전의 그램과 그때 보이던 글자.
  initialGrams: string;
  initialText: string;
}

/**
 * 장비 무게 칸의 입력 상태(WU-5). 부르는 컴포넌트는 observer여야 한다.
 *
 * `lb·oz`일 때는 온스를 받아 정수 그램으로 넘긴다. 처음 보여주는 온스는 표시용이라
 * 사용자가 고치기 전에는 모델을 건드리지 않고, 고치거나 지웠다가 처음 글자로 되돌리면 원래 그램으로 돌린다.
 */
const useWeightInputState = ({ grams, onChangeGrams }: Params) => {
  const [draft, setDraft] = useState<OunceDraft | null>(null);
  const isImperial = isImperialWeight();
  const currentDraft = draft?.grams === grams ? draft : null;

  const handleChangeGramText = (text: string) => {
    const trimmedValue = text.trim();

    if (!trimmedValue.length) {
      onChangeGrams(trimmedValue);

      return;
    }

    const number = parseFloat(trimmedValue.replace(/[^0-9.-]/g, ''));

    if (!isNaN(number)) {
      onChangeGrams(String(number));
    }
  };

  const handleChangeOunceText = (text: string) => {
    const nextText = normalizeOunceInput(text);

    if (nextText === null) {
      return;
    }

    const initialGrams = currentDraft?.initialGrams ?? grams;
    const initialText = currentDraft?.initialText ?? toOunceInputText(grams);
    const nextGrams =
      nextText === initialText ? initialGrams : toGramsFromOunceInput(nextText);

    setDraft({ text: nextText, grams: nextGrams, initialGrams, initialText });
    onChangeGrams(nextGrams);
  };

  return {
    value: isImperial ? (currentDraft?.text ?? toOunceInputText(grams)) : grams,
    handleChangeText: isImperial ? handleChangeOunceText : handleChangeGramText,
  };
};

export default useWeightInputState;
