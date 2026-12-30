import React, {useMemo} from 'react';
import {FlatList, Image, Pressable, StyleSheet, Text, View} from 'react-native';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {BACKARROWWHITE, STARFILLED, STARUNFILLED} from '../../assets/Icon';

const Review = ({navigation}) => {
  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
      return;
    }
  };

  const onAddReview = () => {
    navigation?.navigate?.('Addreview');
  };

  const reviews = useMemo(
    () => [
      {
        id: '1',
        name: 'Jenny Wilson',
        date: '13 Sep, 2025',
        rating: 4.8,
        text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Pellentesque malesuada eget vitae amet...',
      },
      {
        id: '2',
        name: 'Ronald Richards',
        date: '13 Sep, 2025',
        rating: 4.8,
        text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Pellentesque malesuada eget vitae amet...',
      },
      {
        id: '3',
        name: 'Guy Hawkins',
        date: '13 Sep, 2025',
        rating: 4.8,
        text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Pellentesque malesuada eget vitae amet...',
      },
      {
        id: '4',
        name: 'Savannah Nguyen',
        date: '13 Sep, 2025',
        rating: 4.8,
        text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Pellentesque malesuada eget vitae amet...',
      },
      {
        id: '5',
        name: 'Jenny Wilson',
        date: '13 Sep, 2025',
        rating: 4.8,
        text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Pellentesque malesuada eget vitae amet...',
      },
    ],
    [],
  );

  const summary = useMemo(
    () => ({count: 245, avg: 4.8, stars: 4}),
    [],
  );

  const renderStars = (value, size) => {
    const filledCount = Math.floor(value);
    return (
      <View style={styles.stars}>
        {Array.from({length: 5}).map((_, idx) => (
          <Image
            key={idx}
            source={idx < filledCount ? STARFILLED : STARUNFILLED}
            style={[styles.starIcon, {width: size, height: size}]}
          />
        ))}
      </View>
    );
  };

  const renderItem = ({item}) => {
    const initial = (item.name || 'U').trim().charAt(0).toUpperCase();
    return (
      <View style={styles.reviewRow}>
        <View style={styles.left}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>

          <View style={styles.reviewBody}>
            <View style={styles.nameRow}>
              <Text style={styles.personName}>{item.name}</Text>
              <View style={styles.ratingRight}>
                <Text style={styles.ratingNum}>{Number(item.rating).toFixed(1)}</Text>
                <Text style={styles.ratingLabel}> rating</Text>
              </View>
            </View>

            <Text style={styles.date}>{item.date}</Text>
            <Text style={styles.reviewText}>{item.text}</Text>
          </View>
        </View>

        <View style={styles.right}>
          {renderStars(item.rating, fp(1.4))}
        </View>
      </View>
    );
  };

  return (
    <ScreenWrapper
      topColor="#3F2E93"
      bottomColor="#FFFFFF"
      barStyle="light-content"
      backgroundColor="#FFFFFF">
      <View style={styles.header}>
        <Pressable
          onPress={onBack}
          hitSlop={10}
          style={({pressed}) => [styles.backBtn, pressed && styles.pressed]}>
          <Image source={BACKARROWWHITE} style={styles.backIcon} />
        </Pressable>

        <Text style={styles.headerTitle}>Review</Text>

        <Pressable
          onPress={onAddReview}
          hitSlop={10}
          style={({pressed}) => [styles.headerCta, pressed && styles.pressedHeaderBtn]}>
          <Text style={styles.headerCtaText}>Add Review</Text>
        </Pressable>
      </View>

      <View style={styles.content}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryLeft}>
            <Text style={styles.countText}>{summary.count} Reviews</Text>
            <View style={styles.avgRow}>
              <Text style={styles.avgText}>{summary.avg}</Text>
              {renderStars(summary.stars, fp(1.35))}
            </View>
          </View>

          <Pressable
            onPress={onAddReview}
            style={({pressed}) => [styles.orangeBtn, pressed && styles.pressed]}>
            <Text style={styles.orangeBtnText}>Add Review</Text>
          </Pressable>
        </View>

        <FlatList
          data={reviews}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        />
      </View>
    </ScreenWrapper>
  );
};

export default Review;

const styles = StyleSheet.create({
  header: {
    height: hp(7),
    backgroundColor: '#3F2E93',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp(4),
  },
  backBtn: {
    width: wp(10),
    height: hp(5),
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backIcon: {
    width: wp(5),
    height: wp(5),
    resizeMode: 'contain',
    tintColor: '#FFFFFF',
  },
  headerTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: fp(2.45),
    fontWeight: '700',
    marginLeft: wp(2),
  },
  headerCta: {
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: wp(2),
    paddingHorizontal: wp(3.2),
    paddingVertical: hp(0.6),
  },
  headerCtaText: {
    color: '#FFFFFF',
    fontSize: fp(1.3),
    fontWeight: '700',
  },
  content: {
    flex: 1,
    paddingHorizontal: wp(6),
    paddingTop: hp(2),
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(1.5),
  },
  summaryLeft: {
    flex: 1,
    paddingRight: wp(3),
  },
  countText: {
    fontSize: fp(1.75),
    fontWeight: '900',
    color: '#111118',
  },
  avgRow: {
    marginTop: hp(0.7),
    flexDirection: 'row',
    alignItems: 'center',
  },
  avgText: {
    fontSize: fp(1.3),
    fontWeight: '700',
    color: '#111118',
    marginRight: wp(2),
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starIcon: {
    resizeMode: 'contain',
    marginRight: wp(0.6),
  },
  orangeBtn: {
    backgroundColor: '#FF7A3D',
    borderRadius: wp(2),
    paddingHorizontal: wp(3.5),
    paddingVertical: hp(0.7),
  },
  orangeBtnText: {
    color: '#FFFFFF',
    fontSize: fp(1.25),
    fontWeight: '800',
  },
  list: {
    paddingBottom: hp(2),
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: hp(1.8),
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    paddingRight: wp(3),
  },
  avatar: {
    width: wp(12),
    height: wp(12),
    borderRadius: wp(6),
    backgroundColor: '#E9E8FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  avatarText: {
    fontSize: fp(1.85),
    fontWeight: '900',
    color: '#443297',
  },
  reviewBody: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  personName: {
    flex: 1,
    fontSize: fp(1.7),
    fontWeight: '900',
    color: '#111118',
  },
  ratingRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: wp(2),
  },
  ratingNum: {
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#111118',
  },
  ratingLabel: {
    fontSize: fp(1.15),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  date: {
    marginTop: hp(0.4),
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  reviewText: {
    marginTop: hp(0.9),
    fontSize: fp(1.3),
    fontWeight: '500',
    color: '#6C6C7A',
    lineHeight: fp(1.9),
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    paddingTop: hp(0.3),
  },
  pressed: {
    opacity: 0.75,
  },
  pressedBtn: {
    opacity: 0.9,
  },
  pressedHeaderBtn: {
    opacity: 0.85,
  },
});
