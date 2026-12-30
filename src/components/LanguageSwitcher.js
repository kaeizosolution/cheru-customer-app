import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {fp, hp, wp} from '../helpers/Dimensions';
import {getAccessToken} from '../helpers/Auth';
import {applyLanguage, getCurrentIso, getSavedLanguageId, loadLanguages} from '../helpers/Language';

/**
 * Globe button showing the current language; opens a popup with the
 * ec_language list. Used on the Login / Register / Forgot password screens.
 */
const LanguageSwitcher = ({style}) => {
  const {t, i18n} = useTranslation();
  const [open, setOpen] = useState(false);
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(0);
  const [switchingId, setSwitchingId] = useState(0);

  useEffect(() => {
    getSavedLanguageId().then(setSelectedId);
  }, [i18n.language]);

  const openPicker = async () => {
    setOpen(true);
    if (languages.length) {
      return;
    }
    setLoading(true);
    const {languages: list} = await loadLanguages();
    setLanguages(list);
    setLoading(false);
  };

  const onSelect = async lang => {
    if (switchingId) {
      return;
    }
    setSwitchingId(Number(lang.language_id));
    const token = await getAccessToken();
    await applyLanguage(lang, token);
    setSelectedId(Number(lang.language_id));
    setSwitchingId(0);
    setOpen(false);
  };

  const isActive = lang =>
    selectedId ? Number(lang.language_id) === selectedId : String(lang.iso_code).toLowerCase() === getCurrentIso();

  return (
    <>
      <Pressable
        onPress={openPicker}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('Change Language')}
        style={({pressed}) => [styles.trigger, pressed && styles.pressed, style]}>
        <Text style={styles.globe}>🌐</Text>
        <Text style={styles.triggerText}>{getCurrentIso().toUpperCase()}</Text>
        <Text style={styles.caret}>▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{t('Select Language')}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={10} style={({pressed}) => [styles.closeBtn, pressed && styles.pressed]}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            {loading ? (
              <ActivityIndicator size="large" color="#3F2E93" style={styles.loader} />
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
                {languages.map(lang => {
                  const active = isActive(lang);
                  const switching = switchingId === Number(lang.language_id);
                  return (
                    <Pressable
                      key={String(lang.language_id)}
                      disabled={!!switchingId}
                      onPress={() => onSelect(lang)}
                      style={({pressed}) => [styles.row, active && styles.rowActive, pressed && styles.pressed]}>
                      <View style={[styles.badge, active && styles.badgeActive]}>
                        <Text style={[styles.badgeText, active && styles.badgeTextActive]}>
                          {String(lang.iso_code || '').toUpperCase()}
                        </Text>
                      </View>
                      <Text style={[styles.rowText, active && styles.rowTextActive]}>{lang.name}</Text>
                      {switching ? (
                        <ActivityIndicator size="small" color="#3F2E93" />
                      ) : active ? (
                        <Text style={styles.check}>✓</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
};

export default LanguageSwitcher;

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.75,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    borderWidth: 1,
    borderColor: '#DCD6F7',
    backgroundColor: '#F6F4FF',
    borderRadius: wp(6),
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.6),
  },
  globe: {
    fontSize: fp(1.8),
  },
  triggerText: {
    marginLeft: wp(1.5),
    fontSize: fp(1.4),
    fontWeight: '800',
    color: '#3F2E93',
  },
  caret: {
    marginLeft: wp(1),
    fontSize: fp(1.3),
    color: '#3F2E93',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: wp(5),
    borderTopRightRadius: wp(5),
    paddingHorizontal: wp(5),
    paddingTop: hp(2),
    paddingBottom: hp(3),
    maxHeight: hp(75),
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(1.2),
  },
  sheetTitle: {
    fontSize: fp(2),
    fontWeight: '800',
    color: '#111118',
  },
  closeBtn: {
    width: wp(9),
    height: wp(9),
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: fp(2.8),
    color: '#111118',
  },
  loader: {
    marginVertical: hp(4),
  },
  list: {
    paddingBottom: hp(1),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp(1.4),
    paddingHorizontal: wp(3),
    borderRadius: wp(2.5),
    marginBottom: hp(0.8),
    borderWidth: 1,
    borderColor: '#EFEFF5',
  },
  rowActive: {
    backgroundColor: '#F3F4F8',
    borderColor: '#3F2E93',
  },
  badge: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(5),
    backgroundColor: '#F3F4F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeActive: {
    backgroundColor: '#3F2E93',
  },
  badgeText: {
    fontSize: fp(1.3),
    fontWeight: '800',
    color: '#3F2E93',
  },
  badgeTextActive: {
    color: '#FFFFFF',
  },
  rowText: {
    flex: 1,
    marginLeft: wp(4),
    fontSize: fp(1.7),
    fontWeight: '600',
    color: '#111118',
  },
  rowTextActive: {
    color: '#3F2E93',
    fontWeight: '800',
  },
  check: {
    fontSize: fp(1.9),
    fontWeight: '900',
    color: '#3F2E93',
  },
});
