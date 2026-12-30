import React, {useMemo, useState} from 'react';
import {Alert, StyleSheet, Text, View} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import Textbox from '../../components/Textbox';
import Button from '../../components/Button';
import {fp, hp, wp} from '../../helpers/Dimensions';

const Addreview = ({navigation}) => {
  const [name, setName] = useState('');
  const [experience, setExperience] = useState('');
  const [rating, setRating] = useState(0);

  const ratingLabel = useMemo(() => rating.toFixed(1), [rating]);

  const onSubmit = () => {
    Alert.alert('Review Submitted', `Name: ${name}\nRating: ${ratingLabel}`);
  };

  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
      return;
    }
  };

  return (
    <ScreenWrapper
      topColor="#3F2E93"
      bottomColor="#FFFFFF"
      barStyle="light-content"
      backgroundColor="#FFFFFF">
      <Header title="Add Review" onBack={onBack} />

      <View style={styles.content}>
        <Textbox
          label="Name"
          placeholder="Type your name"
          value={name}
          onChangeText={setName}
        />

        <Textbox
          label="How was your experience ?"
          placeholder="Describe your experience?"
          value={experience}
          onChangeText={setExperience}
          multiline
          numberOfLines={6}
        />

        <View style={styles.ratingContainer}>
          <Text style={styles.label}>Star</Text>

          <View style={styles.sliderRow}>
            <Text style={styles.minMax}>0.0</Text>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {width: `${Math.max(0, Math.min(100, (rating / 5) * 100))}%`},
                ]}
              />
              <View style={[styles.thumb, {left: `${(rating / 5) * 100}%`}]} />
            </View>
            <Text style={styles.minMax}>5.0</Text>
          </View>

          <View style={styles.stepRow}>
            {[0, 1, 2, 3, 4, 5].map(v => {
              const active = Math.round(rating) === v;
              return (
                <Text
                  key={v}
                  onPress={() => setRating(v)}
                  style={[styles.step, active && styles.stepActive]}>
                  {v}
                </Text>
              );
            })}
            <Text style={styles.current}>{ratingLabel}</Text>
          </View>
        </View>

        <Button title="Submit" onPress={onSubmit} style={styles.submit} />
      </View>
    </ScreenWrapper>
  );
};

export default Addreview;

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: wp(6),
    paddingTop: hp(2),
  },
  ratingContainer: {
    marginTop: hp(2),
  },
  label: {
    fontSize: fp(1.8),
    fontWeight: '700',
    color: '#1D1D2A',
    marginBottom: hp(1),
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  minMax: {
    width: wp(8),
    fontSize: fp(1.4),
    color: '#6C6C7A',
  },
  track: {
    flex: 1,
    height: hp(0.8),
    backgroundColor: '#E7E8F0',
    borderRadius: hp(1),
    marginHorizontal: wp(3),
    justifyContent: 'center',
  },
  fill: {
    height: hp(0.8),
    backgroundColor: '#A48BFF',
    borderRadius: hp(1),
  },
  thumb: {
    position: 'absolute',
    width: wp(3),
    height: wp(3),
    borderRadius: wp(1.5),
    backgroundColor: '#7F63FF',
    marginLeft: -(wp(1.5)),
  },
  stepRow: {
    marginTop: hp(1),
    flexDirection: 'row',
    alignItems: 'center',
  },
  step: {
    fontSize: fp(1.4),
    color: '#6C6C7A',
    marginRight: wp(2),
    paddingHorizontal: wp(1),
    paddingVertical: hp(0.3),
  },
  stepActive: {
    color: '#3F2E93',
    fontWeight: '700',
  },
  current: {
    marginLeft: 'auto',
    fontSize: fp(1.4),
    color: '#1D1D2A',
    fontWeight: '700',
  },
  submit: {
    marginTop: hp(3),
  },
});
