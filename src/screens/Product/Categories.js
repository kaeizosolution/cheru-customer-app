import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import Search from '../../components/Search';
import Footer from '../../components/Footer';
import PrimaryHeader from '../../components/PrimaryHeader';
import {FORWARDARROWWHITE} from '../../assets/Icon';

// Category browser.
// - Tap a category NAME: show its subcategories (or its products if it has none).
// - Tap VIEW: open the product listing for that category.
// - Breadcrumb at the top jumps back to any parent level; Android back goes up one level.
// API: POST /api/v1/homepage/categories {parent_id} -> [{id, name, has_children, children_count}]
const Categories = ({navigation}) => {
  const {t} = useTranslation();
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState([]);
  const [path, setPath] = useState([]); // chain of opened categories, root first
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState(null);

  const resetSearch = () => {
    setQuery('');
  };

  // Fetches the children of a category without touching the screen's list.
  // Returns null on failure so callers can tell "error" from "no subcategories".
  const fetchCategories = async (parentId = 0) => {
    try {
      const res = await fetch(`${APIURL}/api/v1/homepage/categories`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({parent_id: Number(parentId) || 0}),
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return null;
      }

      const rawPayload =
        json?.data?.categories ??
        json?.data?.data?.categories ??
        json?.data?.data ??
        json?.data ??
        [];

      const listPayload = rawPayload?.data ?? rawPayload?.categories ?? rawPayload;
      return Array.isArray(listPayload) ? listPayload : [];
    } catch (e) {
      return null;
    }
  };

  // Ignore responses from older requests (e.g. user jumped levels quickly)
  const loadIdRef = useRef(0);

  // Fetches a level and shows it.
  const loadCategories = async (parentId = 0) => {
    const loadId = ++loadIdRef.current;
    setLoading(true);
    const list = await fetchCategories(parentId);
    if (loadId !== loadIdRef.current) {
      return;
    }
    setCategories(Array.isArray(list) ? list : []);
    setLoading(false);
  };

  useEffect(() => {
    loadCategories(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const catId = cat => cat?.id ?? cat?.category_id;
  const catName = cat => String(cat?.name ?? cat?.category_name ?? '');
  const childCount = cat => Number(cat?.children_count ?? 0) || 0;
  // undefined = API didn't say; we'll check by fetching
  const hasChildren = cat => {
    if (cat?.has_children === true || String(cat?.has_children) === 'true' || childCount(cat) > 0) {
      return true;
    }
    if (cat?.has_children === false || String(cat?.has_children) === 'false') {
      return false;
    }
    return undefined;
  };

  const openListing = cat => {
    navigation?.navigate?.('Listing', {
      category_id: catId(cat),
      category_name: catName(cat),
    });
  };

  // Tap on a category name: drill into its subcategories, or show products if it has none.
  const openCategory = async cat => {
    const id = catId(cat);
    if (!id || openingId != null) {
      return;
    }
    if (hasChildren(cat) === false) {
      openListing(cat);
      return;
    }

    setOpeningId(id);
    try {
      const subcategories = await fetchCategories(id);
      if (Array.isArray(subcategories) && subcategories.length > 0) {
        loadIdRef.current += 1; // cancel any older level still loading
        setCategories(subcategories);
        setPath(prev => [...prev, cat]);
        setQuery('');
        setLoading(false);
      } else {
        openListing(cat);
      }
    } finally {
      setOpeningId(null);
    }
  };

  // Show the level whose parent is path[depth - 1] (depth 0 = all parent categories).
  const goToDepth = depth => {
    if (depth >= path.length) {
      return;
    }
    const newPath = path.slice(0, depth);
    setPath(newPath);
    setQuery('');
    const parent = newPath[newPath.length - 1];
    loadCategories(parent ? catId(parent) : 0);
  };

  // Returns false at the top level so the back button can leave the screen.
  const goUpOneLevel = () => {
    if (!path.length) {
      return false;
    }
    goToDepth(path.length - 1);
    return true;
  };

  // Android back button: go up one category level before leaving the screen.
  // Only active while this screen is focused, so it doesn't affect Listing etc.
  const goUpRef = useRef(goUpOneLevel);
  goUpRef.current = goUpOneLevel;
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => goUpRef.current());
      return () => sub.remove();
    }, []),
  );

  const filteredCategories = useMemo(() => {
    const q = String(query || '').trim().toLowerCase();
    const list = Array.isArray(categories) ? categories : [];
    if (!q) {
      return list;
    }
    return list.filter(c => catName(c).toLowerCase().includes(q));
  }, [categories, query]);

  const onFooterPress = key => {
    if (key === 'Home') {
      navigation?.navigate?.('Home');
      return;
    }
    if (key === 'Category') {
      // Already here: jump back to the top level
      if (path.length) {
        goToDepth(0);
      }
      return;
    }
    if (key === 'Cart') {
      navigation?.navigate?.('Cart');
      return;
    }
    if (key === 'Account') {
      navigation?.navigate?.('My');
    }
  };

  const current = path[path.length - 1];
  const levelTitle = current ? catName(current) : t('All Categories');

  const renderBreadcrumb = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.crumbRow}
      keyboardShouldPersistTaps="handled">
      {[{root: true}, ...path].map((node, depth) => {
        const isLast = depth === path.length;
        const label = node.root ? t('All Categories') : catName(node);
        return (
          <View key={node.root ? 'root' : `${depth}-${catId(node)}`} style={styles.crumbItem}>
            {depth > 0 ? <Text style={styles.crumbSep}>{'\u203A'}</Text> : null}
            <Pressable
              disabled={isLast}
              onPress={() => goToDepth(depth)}
              hitSlop={6}
              accessibilityRole="link"
              accessibilityState={{disabled: isLast}}
              style={({pressed}) => [pressed && styles.pressed]}>
              <Text style={[styles.crumbText, isLast ? styles.crumbTextCurrent : styles.crumbTextLink]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );

  const renderRow = (cat, idx, arr) => {
    const id = catId(cat);
    const name = catName(cat);
    const kids = hasChildren(cat);
    const count = childCount(cat);
    const busy = openingId != null && String(openingId) === String(id);
    const last = idx === arr.length - 1;

    return (
      <View key={String(id ?? name)} style={[styles.row, !last && styles.rowBorder]}>
        <Pressable
          onPress={() => openCategory(cat)}
          disabled={openingId != null}
          accessibilityRole="button"
          accessibilityLabel={kids ? t('Show subcategories of', {name}) : name}
          style={({pressed}) => [styles.rowMain, pressed && styles.pressedRow]}>
          <View style={styles.initialCircle}>
            <Text style={styles.initialText}>{name.trim().charAt(0).toUpperCase() || '?'}</Text>
          </View>
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowName} numberOfLines={2}>
              {name}
            </Text>
            {kids ? (
              <Text style={styles.rowMeta}>
                {count > 0 ? t('Subcategories Count', {count}) : t('Has subcategories')}
              </Text>
            ) : null}
          </View>
          {busy ? (
            <ActivityIndicator size="small" color="#443297" style={styles.rowChevron} />
          ) : kids ? (
            <Text style={styles.rowChevron}>{'\u203A'}</Text>
          ) : null}
        </Pressable>

        <Pressable
          onPress={() => openListing(cat)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('View products in', {name})}
          style={({pressed}) => [styles.viewBtn, pressed && styles.pressed]}>
          <Text style={styles.viewText}>{t('View')}</Text>
          <Image source={FORWARDARROWWHITE} style={styles.viewIcon} />
        </Pressable>
      </View>
    );
  };

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <View style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <PrimaryHeader />

          <View style={styles.searchRow}>
            <Search
              value={query}
              onChangeText={setQuery}
              placeholder={t('Search product here...')}
              style={styles.search}
              navigation={navigation}
              onReset={resetSearch}
            />
          </View>

          {renderBreadcrumb()}

          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={2}>
              {levelTitle}
            </Text>
            {!loading ? (
              <Text style={styles.titleCount}>{t('Categories Count', {count: filteredCategories.length})}</Text>
            ) : null}
          </View>

          <View style={styles.listCard}>
            {loading ? (
              <View style={styles.stateBox}>
                <ActivityIndicator size="large" color="#443297" />
              </View>
            ) : filteredCategories.length ? (
              filteredCategories.map(renderRow)
            ) : (
              <View style={styles.stateBox}>
                <Text style={styles.emptyText}>{t('No categories found')}</Text>
              </View>
            )}
          </View>

          <View style={styles.bottomPad} />
        </ScrollView>

        <Footer active="Category" onPress={onFooterPress} />
      </View>
    </ScreenWrapper>
  );
};

export default Categories;

const PURPLE = '#443297';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F7F8FC',
  },
  scrollContent: {
    paddingBottom: hp(2),
  },
  pressed: {
    opacity: 0.7,
  },
  pressedRow: {
    backgroundColor: '#F3F4F8',
  },

  searchRow: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.2),
    backgroundColor: '#3F2E93',
    // Keep the search results dropdown above the content that follows this row
    zIndex: 20,
  },
  search: {
    borderWidth: 0,
  },

  // Breadcrumb
  crumbRow: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.8),
    alignItems: 'center',
  },
  crumbItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  crumbSep: {
    marginHorizontal: wp(1.8),
    fontSize: fp(1.8),
    color: '#9B9BAB',
  },
  crumbText: {
    fontSize: fp(1.35),
    maxWidth: wp(40),
  },
  crumbTextLink: {
    color: PURPLE,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  crumbTextCurrent: {
    color: '#6C6C7A',
    fontWeight: '600',
  },

  titleRow: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.2),
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    fontSize: fp(2.1),
    fontWeight: '900',
    color: '#111118',
  },
  titleCount: {
    marginLeft: wp(2),
    fontSize: fp(1.3),
    fontWeight: '600',
    color: '#6C6C7A',
  },

  listCard: {
    marginTop: hp(1.4),
    marginHorizontal: wp(4),
    borderRadius: wp(3.5),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E8F0',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: wp(3),
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFF5',
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp(1.5),
    paddingLeft: wp(3.5),
    paddingRight: wp(2),
  },
  initialCircle: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(5),
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  initialText: {
    fontSize: fp(1.7),
    fontWeight: '900',
    color: PURPLE,
  },
  rowTextWrap: {
    flex: 1,
  },
  rowName: {
    fontSize: fp(1.6),
    fontWeight: '700',
    color: '#111118',
  },
  rowMeta: {
    marginTop: hp(0.2),
    fontSize: fp(1.2),
    fontWeight: '500',
    color: '#6C6C7A',
  },
  rowChevron: {
    marginLeft: wp(2),
    fontSize: fp(2.6),
    color: '#9B9BAB',
    width: wp(5),
    textAlign: 'center',
  },

  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PURPLE,
    borderRadius: wp(5),
    paddingVertical: hp(0.8),
    paddingHorizontal: wp(3),
  },
  viewText: {
    color: '#FFFFFF',
    fontSize: fp(1.25),
    fontWeight: '800',
    marginRight: wp(1.2),
  },
  viewIcon: {
    width: fp(1.3),
    height: fp(1.3),
    resizeMode: 'contain',
    tintColor: '#FFFFFF',
  },

  stateBox: {
    paddingVertical: hp(5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: fp(1.45),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  bottomPad: {
    height: hp(2),
  },
});
