import React, {useEffect, useRef, useState} from 'react';
import {Image, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {fp, hp, wp} from '../helpers/Dimensions';
import {SEARCHBLACKICON} from '../assets/Icon';
import {APIURL} from '../helpers/Constants';
import {getAccessToken} from '../helpers/Auth';

const Search = ({
  value,
  onChangeText,
  placeholder,
  onSearch,
  style,
  inputStyle,
  editable = true,
  navigation,
  onReset,
  ...rest
}) => {
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const isMounted = useRef(true);
  // Term the customer submitted; a suggestion request still in flight for it must not reopen the dropdown
  const submittedRef = useRef('');

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      setSearchResults([]);
      setShowDropdown(false);
    };
  }, []);

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      if (value && value.length >= 2) {
        performSearch(value);
      } else {
        setSearchResults([]);
        setShowDropdown(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [value]);

  const performSearch = async (searchTerm) => {
    try {
      setSearching(true);
      const token = await getAccessToken();
      const authValue = token
        ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
        : '';

      const body = new FormData();
      body.append('term', searchTerm);

      const res = await fetch(`${APIURL}/api/v1/homepage/smart-search`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(authValue ? {Authorization: authValue} : null),
          ...(token ? {token: String(token)} : null),
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);

      if (isMounted.current) {
        if (ok) {
          const products = json?.data?.products ?? json?.data ?? json?.products ?? [];
          setSearchResults(Array.isArray(products) ? products : []);
          setShowDropdown(submittedRef.current !== String(searchTerm).trim());
        } else {
          setSearchResults([]);
          setShowDropdown(false);
        }
      }
    } catch (e) {
      if (isMounted.current) {
        setSearchResults([]);
        setShowDropdown(false);
      }
    } finally {
      if (isMounted.current) {
        setSearching(false);
      }
    }
  };

  // Search icon / keyboard "search" key: open the full results list for the typed term.
  // Screens can override with onSearch; by default it opens Listing in search mode.
  const handleSearch = () => {
    const term = String(value ?? '').trim();
    setShowDropdown(false);
    if (!term) {
      return;
    }
    submittedRef.current = term;
    Keyboard.dismiss();
    if (onSearch) {
      onSearch(term);
      return;
    }
    if (navigation) {
      // push (not navigate) so each search is its own page and Back returns to the previous one
      if (typeof navigation.push === 'function') {
        navigation.push('Listing', {search_query: term});
      } else {
        navigation.navigate?.('Listing', {search_query: term});
      }
    }
  };

  const handleChangeText = text => {
    submittedRef.current = '';
    onChangeText?.(text);
  };

  const handleProductPress = (product) => {
    const productId = product?.product_id ?? product?.id;
    if (productId && navigation) {
      navigation?.navigate?.('Productdesc', {product_id: productId});
      onReset?.();
    }
    setShowDropdown(false);
  };

  const renderSearchItem = ({item}) => {
    const name = item?.product_name ?? item?.name ?? item?.title ?? '';
    const price = item?.price ?? item?.sale_price ?? item?.regular_price ?? 0;
    const image = item?.image_url ?? item?.image ?? item?.thumbnail ?? '';

    return (
      <Pressable
        onPress={() => handleProductPress(item)}
        style={({pressed}) => [styles.resultItem, pressed && styles.pressed]}>
        {image ? (
          <Image source={{uri: image}} style={styles.resultImage} />
        ) : (
          <View style={styles.resultImagePlaceholder} />
        )}
        <View style={styles.resultInfo}>
          <Text style={styles.resultName} numberOfLines={2}>
            {name}
          </Text>
          <Text style={styles.resultPrice}>{price}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.wrapper, style]}>
      <View style={styles.container}>
        <TextInput
          value={value}
          onChangeText={handleChangeText}
          placeholder={placeholder}
          placeholderTextColor="#A8A8B7"
          style={[styles.input, inputStyle]}
          editable={editable}
          autoCapitalize="none"
          returnKeyType="search"
          onSubmitEditing={handleSearch}
          {...rest}
        />

        <Pressable
          hitSlop={10}
          onPress={handleSearch}
          accessibilityRole="button"
          accessibilityLabel="Search"
          style={({pressed}) => [styles.searchBtn, pressed && styles.pressed]}>
          <Image source={SEARCHBLACKICON} style={styles.searchIcon} />
        </Pressable>
      </View>

      {showDropdown && searchResults.length > 0 && (
        <View style={styles.dropdown}>
          <ScrollView
            style={styles.dropdownList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled={true}>
            {searchResults.map((item, index) => (
              <View key={String(item?.product_id ?? item?.id ?? index)}>
                {renderSearchItem({item, index})}
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

export default Search;

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    zIndex: 10,
  },
  container: {
    height: hp(5.5),
    backgroundColor: '#FFFFFF',
    borderRadius: wp(2.5),
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E6E8F0',
  },
  input: {
    flex: 1,
    fontSize: fp(1.7),
    color: '#1D1D2A',
    paddingVertical: 0,
    paddingHorizontal: wp(4),
  },
  pressed: {
    opacity: 0.7,
  },
  searchBtn: {
    width: wp(14),
    height: '100%',
    backgroundColor: '#F5C34B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchIcon: {
    width: fp(2.3),
    height: fp(2.3),
    resizeMode: 'contain',
    tintColor: '#000000',
  },
  dropdown: {
    position: 'absolute',
    top: hp(6),
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: wp(2.5),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    maxHeight: hp(40),
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    zIndex: 100,
  },
  dropdownList: {
    paddingVertical: hp(1),
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp(1.5),
    paddingHorizontal: wp(4),
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  resultImage: {
    width: wp(12),
    height: wp(12),
    borderRadius: wp(2),
    resizeMode: 'cover',
    marginRight: wp(3),
  },
  resultImagePlaceholder: {
    width: wp(12),
    height: wp(12),
    borderRadius: wp(2),
    backgroundColor: '#F0F0F0',
    marginRight: wp(3),
  },
  resultInfo: {
    flex: 1,
  },
  resultName: {
    fontSize: fp(1.5),
    color: '#1D1D2A',
    marginBottom: hp(0.3),
  },
  resultPrice: {
    fontSize: fp(1.4),
    color: '#3F2E93',
    fontWeight: '600',
  },
});
