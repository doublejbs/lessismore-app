import { FC, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgSectionHeaderView from '@/components/acg/AcgSectionHeaderView';
import {
  Acg,
  AcgLayout,
  AcgRadius,
  AcgType,
} from '@/constants/DesignTokens';
import {
  getCampSiteTypeColor,
  getCampSiteTypeLabel,
  getCampSpotRegionLabel,
} from '@/model/camp-site/CampSiteLabels';
import { RecommendedSpot } from '@/model/feed/FeedContentTypes';
import { setPendingCampSite } from '@/model/camp-site/CampSiteMapHandoff';
import app from '@/model/app/App';
import {
  getHomeCarouselCardWidth,
  getHomeCarouselPage,
  getHomeCarouselSnapInterval,
  HOME_CAROUSEL_CARD_GAP,
} from './HomeCarouselLayout';
import HomeCarouselPageDotsView from './HomeCarouselPageDotsView';

interface Props {
  recommendations: RecommendedSpot[];
}

const PHOTO_BAND_HEIGHT = 110;
const CARD_PADDING = 16;

// HM-11: 운영자 추천 박지 캐러셀. 지도 탭 상세 진입은 지도 마커 탭의 기존 경로를 재사용한다.
const HomeRecommendedSpotsView: FC<Props> = ({ recommendations }) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [activePage, setActivePage] = useState(0);
  const [failedImageKeys, setFailedImageKeys] = useState<Set<string>>(
    () => new Set()
  );

  if (recommendations.length === 0) {
    return null;
  }

  const handlePress = (spotId: string) => {
    setPendingCampSite(spotId);
    router.push('/map');
  };

  const handleImageError = (imageKey: string) => {
    setFailedImageKeys(previous => {
      if (previous.has(imageKey)) {
        return previous;
      }

      return new Set(previous).add(imageKey);
    });
  };

  const cardWidth = getHomeCarouselCardWidth(width, recommendations.length);

  const renderCard = ({ content, spot }: RecommendedSpot) => {
    const typeLabel = getCampSiteTypeLabel(spot.type);
    const regionLabel = getCampSpotRegionLabel(spot);
    const imageKey = content.imageUrl
      ? `${spot.id}:${content.imageUrl}`
      : null;
    const showImageBand =
      imageKey !== null && !failedImageKeys.has(imageKey);

    return (
      <TouchableOpacity
        key={spot.id}
        style={[styles.card, { width: cardWidth }]}
        onPress={() => handlePress(spot.id)}
        activeOpacity={0.7}
        accessibilityRole='button'
        accessibilityLabel={app.getL10n().t('home.viewOnMap', {
          name: spot.name,
          type: typeLabel,
          region: regionLabel,
        })}
      >
        {showImageBand ? (
          <Image
            source={{ uri: content.imageUrl! }}
            style={styles.photoBand}
            contentFit='cover'
            cachePolicy='memory-disk'
            onError={() => handleImageError(imageKey!)}
            accessible={false}
          />
        ) : null}
        <View
          style={[styles.body, !showImageBand && styles.bodyWithoutImage]}
        >
          <PretendardText
            weight='medium'
            style={styles.title}
            numberOfLines={2}
          >
            {spot.name}
          </PretendardText>
          <View style={styles.metaRow}>
            <View
              style={[
                styles.typeDot,
                { backgroundColor: getCampSiteTypeColor(spot.type) },
              ]}
            />
            <PretendardText style={styles.meta} numberOfLines={1}>
              {`${typeLabel} · ${regionLabel}`}
            </PretendardText>
          </View>
          {content.summary ? (
            <PretendardText style={styles.summary} numberOfLines={2}>
              {content.summary}
            </PretendardText>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  const visibleImage = recommendations.find(
    ({ content, spot }) =>
      Boolean(content.imageUrl) &&
      !failedImageKeys.has(`${spot.id}:${content.imageUrl}`)
  );

  return (
    <View style={styles.section}>
      <AcgSectionHeaderView title={app.getL10n().t('home.recommendedTitle')} />
      {recommendations.length === 1 ? (
        renderCard(recommendations[0]!)
      ) : (
        <>
          <ScrollView
            horizontal={true}
            showsHorizontalScrollIndicator={false}
            snapToInterval={getHomeCarouselSnapInterval(cardWidth)}
            snapToAlignment='start'
            decelerationRate='fast'
            style={styles.carousel}
            contentContainerStyle={styles.carouselContent}
            onScroll={event => {
              setActivePage(
                getHomeCarouselPage(
                  event.nativeEvent.contentOffset.x,
                  cardWidth,
                  recommendations.length
                )
              );
            }}
            scrollEventThrottle={16}
          >
            {recommendations.map(renderCard)}
          </ScrollView>
          <HomeCarouselPageDotsView
            count={recommendations.length}
            activePage={activePage}
          />
        </>
      )}
      {visibleImage?.content.imageAttribution ? (
        <PretendardText style={styles.credit}>
          {visibleImage.content.imageAttribution}
        </PretendardText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    marginBottom: 26,
  },
  carousel: {
    marginHorizontal: -AcgLayout.screenPadding,
  },
  carouselContent: {
    alignItems: 'stretch',
    gap: HOME_CAROUSEL_CARD_GAP,
    paddingHorizontal: AcgLayout.screenPadding,
  },
  card: {
    backgroundColor: Acg.controlFill,
    borderRadius: AcgRadius.thumb,
    overflow: 'hidden',
  },
  photoBand: {
    width: '100%',
    height: PHOTO_BAND_HEIGHT,
  },
  body: {
    gap: 6,
    padding: CARD_PADDING,
  },
  bodyWithoutImage: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  title: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  meta: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  summary: {
    ...AcgType.body,
    color: Acg.textMuted,
  },
  credit: {
    ...AcgType.meta,
    color: Acg.textMuted,
    marginTop: 10,
    textAlign: 'left',
  },
});

export default observer(HomeRecommendedSpotsView);
