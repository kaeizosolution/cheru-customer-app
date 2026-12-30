import React from 'react';
import {Image, StyleSheet, View} from 'react-native';

/**
 * Image loaded from a URL that shows a plain white box until it has loaded,
 * and when there is no URL (or it fails), instead of a bundled stand-in picture.
 */
const RemoteImage = ({uri, style, ...rest}) => {
  const url = uri ? String(uri).trim() : '';

  if (!url) {
    // resizeMode is an Image-only style; leave it out of the View
    const {resizeMode, tintColor, ...boxStyle} = StyleSheet.flatten(style) || {};
    return <View style={[boxStyle, styles.blank]} />;
  }

  return <Image source={{uri: url}} style={[style, styles.blank]} {...rest} />;
};

const styles = StyleSheet.create({
  blank: {
    backgroundColor: '#FFFFFF',
  },
});

export default RemoteImage;
