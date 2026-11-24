import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgRadius, AcgType, Spacing } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  query: string;
  onPressAdd: (query: string) => void;
}

const BUTTON_MIN_HEIGHT = 44;

/**
 * SR-12 검색 결과 그리드 안 `직접 추가` 칸 — 안내 한 줄 + 보조 알약.
 *
 * 결과가 있으면 SR-11 빈 상태가 안 뜨므로, 비슷한 장비만 뜨는 검색에서도 직접 추가로 가는 길을
 * 그리드 한 칸으로 둔다. 장비 셀과 같은 칸이라 면은 연회색 채움 + 모서리 12, 그림자 없음(HM-8 면).
 * 셀마다 `+`가 있는 화면이라 주 액션이 아니다 — 라임 대신 보조 알약(SR-11 창고 검색과 같은 값).
 */
const SearchListCustomAddCellView: FC<Props> = ({ query, onPressAdd }) => {
  const l10n = app.getL10n();
  const trimmedQuery = query.trim();

  const handlePressAdd = () => {
    onPressAdd(trimmedQuery);
  };

  return (
    <View style={styles.container}>
      <PretendardText style={styles.hint} weight='medium' numberOfLines={2}>
        {l10n.t('search.listCustomAdd.hint')}
      </PretendardText>
      <TouchableOpacity
        style={styles.button}
        onPress={handlePressAdd}
        activeOpacity={0.85}
        accessibilityRole='button'
        accessibilityLabel={l10n.t('search.listCustomAdd.accessibilityLabel', {
          query: trimmedQuery,
        })}
      >
        <PretendardText style={styles.buttonLabel} weight='semibold'>
          {l10n.t('search.emptyCustomAdd.button')}
        </PretendardText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  // 같은 행 장비 셀과 높이가 같게 늘어난다(부모 행 stretch + flex 1). 내용은 가운데.
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.item,
    padding: Spacing.item,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.controlFill,
  },
  hint: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
    textAlign: 'center',
  },
  // SearchEmptyCustomAddView secondaryButton과 같은 값 — 흰 면 + 잉크 1px 테두리 알약.
  // Dynamic Type 대응으로 고정 높이 대신 최소 높이 + 세로 패딩.
  button: {
    minHeight: BUTTON_MIN_HEIGHT,
    borderRadius: BUTTON_MIN_HEIGHT,
    paddingHorizontal: Spacing.section,
    paddingVertical: Spacing.item,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Acg.paper,
    borderWidth: 1,
    borderColor: Acg.ink,
  },
  buttonLabel: {
    ...AcgType.control,
    color: Acg.ink,
  },
});

export default SearchListCustomAddCellView;
