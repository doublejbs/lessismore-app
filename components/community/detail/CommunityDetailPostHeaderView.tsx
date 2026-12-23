import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { observer } from 'mobx-react-lite';
import BagSnapshotGearListView from '@/components/bag-snapshot/BagSnapshotGearListView';
import PretendardText from '@/components/PretendardText';
import TranslationToggleView from '@/components/translation/TranslationToggleView';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import CommunityPost from '@/model/community/CommunityPost';
import CommunityDetail from '@/model/community-detail/CommunityDetail';
import { getCommunityRelativeTime } from '@/model/community/CommunityFormat';
import {
  createCommunityPostContent,
  TRANSLATION_BAG_NAME_FIELD,
  TRANSLATION_BODY_FIELD,
  TRANSLATION_TITLE_FIELD,
} from '@/model/translation/TranslatableContent';
import app from '@/model/app/App';
import CommunityDetailBagSnapshotView from './CommunityDetailBagSnapshotView';
import CommunityDetailPollView from './CommunityDetailPollView';
import CommunityDetailPostActionsView from './CommunityDetailPostActionsView';

interface Props {
  post: CommunityPost;
  detail: CommunityDetail;
  width: number;
}

const MIN_FRAME_RATIO = 0.75; // 4:3
const MAX_FRAME_RATIO = 1.25; // 5:4

const CommunityDetailPostHeaderView = observer(({ post, detail, width }: Props) => {
  const router = useRouter();
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const images = post.getImages().filter(image => !failedImages.includes(image.id));
  const relativeTime = getCommunityRelativeTime(post.getCreatedAt());
  const bagSnapshot = post.getBagSnapshot();
  const translationStore = app.getContentTranslationStore();
  const translatable = createCommunityPostContent(post);

  const pageWidth = Math.max(0, width - AcgLayout.screenPadding * 2);
  const tallestRatio = images.reduce((max, image) => {
    const ratio = image.height / Math.max(1, image.width);

    return Number.isFinite(ratio) ? Math.max(max, ratio) : max;
  }, 0);
  const frameHeight = Math.round(pageWidth * Math.min(MAX_FRAME_RATIO, Math.max(MIN_FRAME_RATIO, tallestRatio)));

  return (
    <View style={styles.header}>
      <View style={styles.meta}>
        <PretendardText weight='semibold' style={styles.author}>
          {post.getAuthorName()}
        </PretendardText>
        <PretendardText style={styles.time}>
          {relativeTime}
        </PretendardText>
      </View>
      <PretendardText weight='semibold' style={styles.title}>
        {translationStore.getText(translatable, TRANSLATION_TITLE_FIELD)}
      </PretendardText>
      <PretendardText selectable style={styles.body}>
        {translationStore.getText(translatable, TRANSLATION_BODY_FIELD)}
      </PretendardText>
      <TranslationToggleView content={translatable} />
      {images.length > 0 && (
        <FlatList
          horizontal
          pagingEnabled={images.length > 1}
          snapToInterval={pageWidth}
          snapToAlignment='start'
          decelerationRate='fast'
          scrollEnabled={images.length > 1}
          data={images}
          keyExtractor={image => image.id}
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: pageWidth, offset: pageWidth * index, index })}
          style={{ width: pageWidth }}
          renderItem={({ item, index }) => (
            <Image
              source={item.url}
              style={[styles.image, { width: pageWidth, height: frameHeight }]}
              contentFit='contain'
              accessibilityLabel={app.getL10n().t('community.detail.photoLabel', { count: index + 1, total: images.length })}
              onError={() => setFailedImages(current => current.includes(item.id) ? current : [...current, item.id])}
            />
          )}
          onMomentumScrollEnd={event => {
            if (pageWidth > 0) {
              const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth);

              setCurrentImageIndex(Math.max(0, Math.min(index, images.length - 1)));
            }
          }}
        />
      )}
      {images.length > 1 && (
        <PretendardText style={styles.indicator}>
          {`${Math.min(currentImageIndex + 1, images.length)}/${images.length}`}
        </PretendardText>
      )}
      {post.hasBagSnapshot() && bagSnapshot ? (
        <>
          <CommunityDetailBagSnapshotView
            snapshot={bagSnapshot}
            name={translationStore.getText(translatable, TRANSLATION_BAG_NAME_FIELD)}
            detail={detail}
          />
          {/* 장비 목록은 그룹 일행 배낭과 같은 공용 뷰다 — 문구·분석 이벤트만 이 화면 것을 쓴다. */}
          <BagSnapshotGearListView
            gears={bagSnapshot.gears}
            getGearUnitText={count =>
              app
                .getL10n()
                .t('community.detail.snapshotSectionGearUnit', { count })
            }
            weightUnitText={app
              .getL10n()
              .t('community.detail.snapshotSectionWeightUnit')}
            separatorText={app
              .getL10n()
              .t('community.detail.snapshotSectionSeparator')}
            onSelectGear={gearId => {
              app
                .getAnalyticsManager()
                ?.logClick('community_snapshot_gear', {
                  gear_id: gearId,
                });
              router.push(`/gear-detail/${gearId}`);
            }}
          />
        </>
      ) : null}
      {post.hasPoll() && <CommunityDetailPollView post={post} detail={detail} />}
      <CommunityDetailPostActionsView post={post} detail={detail} />
      <PretendardText weight='semibold' style={styles.commentsTitle}>
        {app.getL10n().t('community.detail.commentsTitle', { count: post.getCommentCount() })}
      </PretendardText>
    </View>
  );
});

const styles = StyleSheet.create({
  header: { paddingTop: 12, paddingBottom: 8 },
  meta: { gap: 2 },
  author: { ...AcgType.rowSubtitle, color: Acg.ink },
  time: { ...AcgType.meta, color: Acg.textMuted },
  title: { ...AcgType.sectionTitle, color: Acg.ink, marginTop: 12 },
  body: { ...AcgType.body, color: Acg.ink, marginTop: 16 },
  image: { marginTop: 20, backgroundColor: Acg.controlFill },
  indicator: { ...AcgType.meta, color: Acg.textMuted, textAlign: 'center', marginTop: 8 },
  commentsTitle: { ...AcgType.sectionTitle, color: Acg.ink, marginTop: 20, marginBottom: 4 },
});

export default CommunityDetailPostHeaderView;
