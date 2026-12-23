import { FC } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType, Color, Radius } from '@/constants/DesignTokens';
import { VideoReview } from '@/model/review/ReviewTypes';
import app from '@/model/app/App';

interface Props {
  videos: VideoReview[];
  onPressVideo: (video: VideoReview) => void;
  onPressGoogle: () => void;
}

// 구글 후기 행의 HIG 터치 타깃. 고정 높이가 아니라 최소 높이라 Dynamic Type으로 글자가 커지면 따라 자란다.
const GOOGLE_ROW_MIN_HEIGHT = 44;

// 외부 후기 콘텐츠(유튜브 가로 카드 + `Google에서 후기 더 보기` 행) — 박지 상세(CS-3)와
// 장비 상세(GD-6)가 함께 쓴다. 섹션 타이틀·래퍼는 화면별 톤이 달라 부모가 렌더한다.
// 영상이 0건이거나 조회에 실패해도 구글 행은 보인다.
const ReviewSectionView: FC<Props> = ({
  videos,
  onPressVideo,
  onPressGoogle,
}) => {
  const l10n = app.getL10n();
  const googleLabel = l10n.t('app.review.googleMore');

  return (
    <View style={styles.section}>
      {videos.length > 0 ? (
        // 부모 좌우 패딩(20)을 상쇄해 풀블리드로 스크롤 — 좌우 여백이 대칭이 되고
        // 스와이프 가능 영역이 넓어진다. 시작 여백은 contentContainer 패딩으로 복원.
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.videoScrollBleed}
          contentContainerStyle={styles.videoScroll}
        >
          {videos.map(video => (
            <TouchableOpacity
              key={video.videoId}
              style={styles.videoCard}
              onPress={() => onPressVideo(video)}
              activeOpacity={0.7}
              accessibilityRole='link'
              accessibilityLabel={l10n.t('app.review.videoAccessibility', {
                title: video.title,
              })}
            >
              <Image
                source={{ uri: video.thumbnailUrl }}
                style={styles.videoThumb}
                contentFit='cover'
              />
              <PretendardText
                style={styles.videoTitle}
                weight='medium'
                numberOfLines={2}
              >
                {video.title}
              </PretendardText>
              <PretendardText style={styles.videoChannel} numberOfLines={1}>
                {video.channelName}
              </PretendardText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}

      <TouchableOpacity
        style={styles.googleRow}
        onPress={onPressGoogle}
        activeOpacity={0.7}
        accessibilityRole='link'
        accessibilityLabel={googleLabel}
      >
        <PretendardText style={styles.googleLabel} weight='medium'>
          {googleLabel}
        </PretendardText>
        <Ionicons name='open-outline' size={16} color={Acg.textMuted} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  videoScrollBleed: {
    marginHorizontal: -20,
  },
  videoScroll: {
    gap: 12,
    paddingVertical: 4,
    paddingHorizontal: 20,
  },
  videoCard: {
    width: 200,
    gap: 6,
  },
  videoThumb: {
    width: 200,
    aspectRatio: 16 / 9,
    borderRadius: Radius.card,
    backgroundColor: Color.thumbBg,
  },
  videoTitle: {
    ...AcgType.meta,
    color: Color.textPrimary,
  },
  videoChannel: {
    ...AcgType.meta,
    color: Color.textSecondary,
  },
  googleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: GOOGLE_ROW_MIN_HEIGHT,
    paddingVertical: 8,
  },
  googleLabel: {
    ...AcgType.control,
    flex: 1,
    color: Acg.ink,
  },
});

export default observer(ReviewSectionView);
