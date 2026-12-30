import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {fp, hp, wp} from '../helpers/Dimensions';

// Eye icon drawn with Views (no icon library needed). `crossed` adds a slash.
const EyeIcon = ({crossed}) => (
  <View style={styles.eyeBox}>
    <View style={styles.eyeOutline} />
    <View style={styles.eyePupil} />
    {crossed && <View style={styles.eyeSlash} />}
  </View>
);

const Textbox = ({
  label,
  placeholder,
  value,
  onChangeText,
  multiline,
  numberOfLines,
  style,
  inputStyle,
  secureTextEntry,
  passwordToggle,
  ...rest
}) => {
  const {t} = useTranslation();
  const [visible, setVisible] = useState(false);
  const showToggle = !!passwordToggle && !multiline;
  const hidden = showToggle ? !visible : secureTextEntry;

  return (
    <View style={[styles.container, style]}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#A8A8B7"
          multiline={multiline}
          numberOfLines={numberOfLines}
          textAlignVertical={multiline ? 'top' : 'center'}
          secureTextEntry={hidden}
          style={[
            styles.input,
            multiline && styles.multiline,
            inputStyle,
            showToggle && styles.inputWithToggle,
          ]}
          {...rest}
        />
        {showToggle && (
          <Pressable
            onPress={() => setVisible(v => !v)}
            style={styles.toggle}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={visible ? t('Hide password') : t('Show password')}>
            <EyeIcon crossed={!visible} />
          </Pressable>
        )}
      </View>
    </View>
  );
};

export default Textbox;

const EYE_COLOR = '#6C6C7A';

const styles = StyleSheet.create({
  container: {
    marginTop: hp(1.6),
  },
  label: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#111118',
    marginBottom: hp(0.7),
  },
  input: {
    height: hp(5.6),
    backgroundColor: '#EEF2FF',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
    fontSize: fp(1.5),
    color: '#111118',
    fontWeight: '600',
  },
  inputWithToggle: {
    paddingRight: wp(12),
  },
  multiline: {
    height: hp(14),
    paddingTop: hp(1.5),
    paddingBottom: hp(1.5),
  },
  toggle: {
    position: 'absolute',
    right: wp(3),
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: wp(1),
  },
  eyeBox: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A square with two rounded opposite corners, rotated 45°, gives an almond eye shape.
  eyeOutline: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderWidth: 1.8,
    borderColor: EYE_COLOR,
    borderTopLeftRadius: 12,
    borderBottomRightRadius: 12,
    transform: [{rotate: '45deg'}],
  },
  eyePupil: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: EYE_COLOR,
  },
  eyeSlash: {
    position: 'absolute',
    width: 24,
    height: 1.8,
    borderRadius: 1,
    backgroundColor: EYE_COLOR,
    transform: [{rotate: '-45deg'}],
  },
});
