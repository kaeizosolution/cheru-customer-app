import React, {useState} from 'react';
import {ActivityIndicator, Modal, Pressable, StatusBar, StyleSheet, Text, View} from 'react-native';
import Video from 'react-native-video';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

// Full-screen player for a product video (uploaded MP4). Uses the platform's own controls.
const VideoPlayerModal = ({visible, uri, onClose}) => {
  const {t} = useTranslation();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const onShow = () => {
    setLoading(true);
    setFailed(false);
  };

  return (
    <Modal visible={visible} transparent={false} animationType="fade" onRequestClose={onClose} onShow={onShow}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <View style={styles.root}>
        {visible && uri && !failed ? (
          <Video
            source={{uri}}
            style={styles.video}
            resizeMode="contain"
            controls
            paused={false}
            repeat={false}
            onLoad={() => setLoading(false)}
            onReadyForDisplay={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setFailed(true);
            }}
          />
        ) : null}

        {loading && !failed ? (
          <View style={styles.center} pointerEvents="none">
            <ActivityIndicator size="large" color="#FFFFFF" />
          </View>
        ) : null}

        {failed ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{t('Unable to play this video')}</Text>
          </View>
        ) : null}
      </View>

      <Pressable
        onPress={onClose}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={t('Close')}
        style={[styles.closeBtn, {top: insets.top + 12}]}>
        <Text style={styles.closeText}>{'\u2715'}</Text>
      </Pressable>
    </Modal>
  );
};

export default VideoPlayerModal;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  closeBtn: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
});
