import React, { FC, useState, useEffect, useRef } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType, Color, Radius } from '@/constants/DesignTokens';
import CustomGearConfirmView from '@/components/gear/custom/CustomGearConfirmView';
import CustomGear from '@/model/gear/custom/CustomGear';
import LoadingIconView from '@/components/ui/LoadingIconView';
import SheetGrabberView from '@/components/ui/SheetGrabberView';
import WarehouseFilter from '@/model/warehouse/WarehouseFilter';
import CustomGearWeightView from '@/components/gear/custom/CustomGearWeightView';
import CustomGearColorView from '@/components/gear/custom/CustomGearColorView';
import CategoryChipView from '@/components/browse/CategoryChipView';
import AlertView from '@/components/alert/AlertView';
import LogInView from '@/components/login/LogInView';
import ToastView from '@/components/toast/ToastView';
import app from '@/model/app/App';

// 초점이 온 입력칸 위에 남기는 높이 — 라벨 한 줄이 보일 만큼. 하단 버튼이 둘이라 키보드가 올라오면
// 보이는 영역이 좁다. 더 크게 잡으면 작은 화면에서 입력칸이 버튼 뒤로 밀린다.
const FOCUSED_INPUT_TOP_SPACE = 44;
const TOAST_GAP = 8;

interface Props {
  customGear: CustomGear;
}

const CustomGearView: FC<Props> = ({ customGear }) => {
  const scrollViewRef = useRef<ScrollView>(null);
  const nameInputRef = useRef<TextInput>(null);
  const companyInputRef = useRef<TextInput>(null);
  const weightInputRef = useRef<TextInput>(null);
  const colorInputRef = useRef<TextInput>(null);
  const [focusedInput, setFocusedInput] = useState<
    'name' | 'company' | 'weight' | 'color' | null
  >(null);
  // `저장하고 하나 더`로 비운 횟수. 무게 칸이 들고 있는 쓰다 만 글자까지 비우는 데 쓴다.
  const [addedCount, setAddedCount] = useState(0);

  const name = customGear.getName();
  const company = customGear.getCompany();
  const isLoading = customGear.isLoading();

  // 키보드 상태 감지
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  // 스크롤 위치 저장
  const [savedScrollPosition, setSavedScrollPosition] = useState(0);

  // 쓸어내리기·Android 뒤로 가기로 닫힌 것도 모델에 알린다.
  useEffect(() => {
    customGear.setClosed(false);

    return () => {
      customGear.setClosed(true);
    };
  }, [customGear]);

  const scrollToInput = (inputRef: React.RefObject<TextInput | null>) => {
    if (inputRef.current && scrollViewRef.current) {
      setTimeout(() => {
        inputRef.current?.measureLayout(
          scrollViewRef.current as any,
          (_x, y) => {
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, y - FOCUSED_INPUT_TOP_SPACE),
              animated: true,
            });
          },
          () => {}
        );
      }, 300); // 키보드 애니메이션 완료 후 스크롤
    }
  };

  useEffect(() => {
    // 키보드 이벤트 리스너 등록
    const keyboardWillShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      e => {
        setIsKeyboardVisible(true);
        setKeyboardHeight(e.endCoordinates.height);
      }
    );

    const keyboardWillHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setIsKeyboardVisible(false);
        setKeyboardHeight(0);
        setFocusedInput(null);

        // 안드로이드에서 레이아웃 변경 후 스크롤 위치 복원
        if (
          Platform.OS === 'android' &&
          scrollViewRef.current &&
          savedScrollPosition > 0
        ) {
          setTimeout(() => {
            scrollViewRef.current?.scrollTo({
              y: savedScrollPosition,
              animated: false,
            });
          }, 50);
        }
      }
    );

    // 컴포넌트 언마운트 시 리스너 제거
    return () => {
      keyboardWillShowListener?.remove();
      keyboardWillHideListener?.remove();
    };
  }, [savedScrollPosition]);

  useEffect(() => {
    if (isKeyboardVisible && focusedInput) {
      let inputRef;
      if (focusedInput === 'name') {
        inputRef = nameInputRef;
      } else if (focusedInput === 'company') {
        inputRef = companyInputRef;
      } else if (focusedInput === 'weight') {
        inputRef = weightInputRef;
      } else if (focusedInput === 'color') {
        inputRef = colorInputRef;
      }

      if (inputRef) {
        scrollToInput(inputRef);
      }
    }
  }, [isKeyboardVisible, focusedInput]);

  const handleChangeName = (text: string) => {
    customGear.setName(text);
  };

  const handleClickHide = () => {
    customGear.hide();
  };

  const handleAddAnother = () => {
    setAddedCount(count => count + 1);
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    nameInputRef.current?.focus();
  };

  const handleClickSelectFilter = (filter: WarehouseFilter) => {
    customGear.selectFilter(filter);
  };

  const handleChangeCompany = (text: string) => {
    customGear.setCompany(text);
  };

  return (
    <>
      <SafeAreaView
        style={styles.container}
        edges={
          Platform.OS === 'android'
            ? ['top', 'bottom', 'left', 'right']
            : ['bottom', 'left', 'right']
        }
      >
        {isLoading && (
          <View style={styles.loadingOverlay}>
            <LoadingIconView />
          </View>
        )}

        {/* GE-8 직접 입력 모달의 이탈 경로 — 핸들바 + 우상단 닫기. 같은 시트에서 갈라지는
            검색 모달(SearchWarehouseView)과 같은 얼개다. 네이티브 formSheet가 아니라
            pageSheet 모달이라 OS 그래버가 없어 핸들바를 직접 그린다. */}
        <SheetGrabberView />
        <View style={styles.header}>
          <PretendardText weight='bold' style={styles.headerTitle}>
            {app.getL10n().t('warehouse.addGear')}
          </PretendardText>
          <TouchableOpacity
            onPress={handleClickHide}
            style={styles.closeButton}
            accessibilityRole='button'
            accessibilityLabel={app.getL10n().t('common.close')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name='close' size={24} color={Color.textPrimary} />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
          enabled={Platform.OS === 'ios'}
        >
          <ScrollView
            ref={scrollViewRef}
            style={styles.scrollView}
            // 헤더가 JS 행이라 시스템 인셋 보정이 필요 없다 — 자동 보정은 끄고 패딩만 쓴다.
            contentInsetAdjustmentBehavior='never'
            contentContainerStyle={[
              styles.scrollContent,
              isKeyboardVisible && styles.scrollContentKeyboardVisible,
            ]}
            keyboardShouldPersistTaps='handled'
            showsVerticalScrollIndicator={false}
            keyboardDismissMode='interactive'
            onScroll={e => {
              if (Platform.OS === 'android') {
                setSavedScrollPosition(e.nativeEvent.contentOffset.y);
              }
            }}
            scrollEventThrottle={16}
          >
            <View style={styles.inputSection}>
              <PretendardText weight='medium' style={styles.label}>
                {app.getL10n().t('gearEdit.productName')}
                <PretendardText weight='medium' style={styles.requiredMark}>
                  {' '}
                  *
                </PretendardText>
              </PretendardText>
              <View style={styles.inputContainer}>
                <TextInput
                  ref={nameInputRef}
                  style={styles.input}
                  placeholder={app.getL10n().t('gearEdit.productNamePlaceholder')}
                  value={name}
                  onChangeText={handleChangeName}
                  onFocus={() => setFocusedInput('name')}
                />
                {name ? (
                  <TouchableOpacity
                    onPress={() => customGear.setName('')}
                    style={styles.clearButton}
                    accessibilityRole='button'
                    accessibilityLabel={app.getL10n().t('gearEdit.clearInput')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name='close-circle'
                      size={20}
                      color={Color.iconMuted}
                    />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
            <View style={styles.inputSection}>
              <PretendardText weight='medium' style={styles.label}>
                {app.getL10n().t('gearEdit.brand')}
              </PretendardText>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  placeholder={app.getL10n().t('gearEdit.brandPlaceholder')}
                  value={company}
                  onChangeText={handleChangeCompany}
                  onFocus={() => setFocusedInput('company')}
                  ref={companyInputRef}
                />
                {company ? (
                  <TouchableOpacity
                    onPress={() => customGear.setCompany('')}
                    style={styles.clearButton}
                    accessibilityRole='button'
                    accessibilityLabel={app.getL10n().t('gearEdit.clearInput')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name='close-circle'
                      size={20}
                      color={Color.iconMuted}
                    />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
            <CustomGearWeightView
              key={addedCount}
              ref={weightInputRef}
              customGear={customGear}
              onFocus={() => setFocusedInput('weight')}
            />
            <View style={styles.inputSection}>
              <PretendardText weight='medium' style={styles.label}>
                {app.getL10n().t('gearEdit.category')}
              </PretendardText>
              <View style={styles.filterContainer}>
                {customGear.mapFilters(filter => (
                  <CategoryChipView
                    key={filter.getFilter()}
                    label={filter.getLabel()}
                    selected={filter.isSelected()}
                    onPress={() => handleClickSelectFilter(filter)}
                  />
                ))}
              </View>
            </View>
            <CustomGearColorView
              ref={colorInputRef}
              customGear={customGear}
              onFocus={() => setFocusedInput('color')}
            />
            <View style={styles.scrollBottomPadding} />
          </ScrollView>
          <View
            style={[
              styles.confirmButtonContainer,
              {
                paddingBottom:
                  Platform.OS === 'ios' && isKeyboardVisible
                    ? keyboardHeight - 180
                    : 16,
              },
            ]}
          >
            {/* 네이티브 모달이라 앱 공용 토스트가 가려진다. 키보드 위에 보이도록 버튼 바로 위에 띄운다. */}
            <View style={styles.toastAnchor}>
              <ToastView
                toastManager={app.getToastManager()!}
                bottom={TOAST_GAP}
              />
            </View>
            <CustomGearConfirmView
              customGear={customGear}
              onAddAnother={handleAddAnother}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      {/* 네이티브 모달 위에는 공용 Layout의 로그인 모달이 뜨지 못한다. 다른 모달 화면처럼 안에 둔다. */}
      <LogInView logInAlertManager={app.getLogInAlertManager()!} />
      <AlertView alertManager={app.getAlertManager()!} />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Acg.bg,
    justifyContent: 'flex-end',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
  },
  scrollContent: {
    gap: 28,
    paddingTop: 20,
  },
  scrollContentKeyboardVisible: {
    paddingBottom: 20,
  },
  scrollBottomPadding: {
    height: 20,
  },
  confirmButtonContainer: {
    padding: 16,
    borderTopColor: Color.borderLight,
  },
  toastAnchor: {
    height: 0,
    zIndex: 1,
  },
  inputSection: {
    flexDirection: 'column',
    gap: 12,
  },
  label: {
    ...AcgType.rowSubtitle,
  },
  requiredMark: {
    color: '#FF3B30',
  },
  inputContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    // 단일행 TextInput — 줄간을 얹지 않는다(HM-8, 안드로이드 커서 이슈).
    fontSize: AcgType.control.fontSize,
    letterSpacing: AcgType.control.letterSpacing,
    borderRadius: Radius.input,
    backgroundColor: Color.inputBg,
    borderWidth: 1,
    borderColor: Color.borderLight,
    padding: 16,
  },
  clearButton: {
    position: 'absolute',
    right: 16,
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 28,
    minWidth: 28,
  },
  filterContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 12,
    minHeight: 56,
  },
  headerTitle: {
    ...AcgType.sectionTitle,
    color: Color.textPrimary,
  },
  // HIG 최소 터치 타깃 44×44pt.
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default observer(CustomGearView);
