import { Pressable, StyleSheet, Text, View, Image } from 'react-native'
import React, { useCallback } from 'react'

import { CARTBLACKICON, LOGOWHITE } from '../assets/Icon'
import { wp, hp, fp } from '../helpers/Dimensions'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { useTranslation } from 'react-i18next'
import { useCart } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'
import CountBadge from './CountBadge'

const PrimaryHeader = () => {

    const navigation = useNavigation();
    const { t } = useTranslation();
    const { cartCount, refreshCartCount } = useCart();
    const { refreshWishlist } = useWishlist();

    // Re-read the cart and wishlist whenever a screen with this header comes into view,
    // so changes made elsewhere (e.g. on the Cart or Wishlist screen) show up here.
    useFocusEffect(
        useCallback(() => {
            refreshCartCount();
            refreshWishlist();
        }, [refreshCartCount, refreshWishlist])
    );


    return (
        <View style={styles.headerRow}>
            <Pressable onPress={() => navigation?.navigate?.('Home')}>
                <Image source={LOGOWHITE} style={styles.headerLogo} />
            </Pressable>
            <View style={styles.headerRight}>
                <Pressable
                    onPress={() => navigation?.navigate?.('Wishlist')}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={t('Wishlist')}
                    style={({ pressed }) => [styles.headerIconBtn, pressed && styles.pressed]}>
                    <Text style={styles.headerHeart}>{'\u2661\uFE0E'}</Text>
                </Pressable>
                <Pressable
                    onPress={() => navigation?.navigate?.('Cart')}
                    hitSlop={10}
                    style={({ pressed }) => [styles.headerIconBtn, pressed && styles.pressed]}>
                    <Image source={CARTBLACKICON} style={styles.headerIcon} />
                    <CountBadge count={cartCount} />
                </Pressable>
            </View>
        </View>
    )
}

export default PrimaryHeader

const styles = StyleSheet.create({
    headerRow: {
        paddingHorizontal: wp(4),
        paddingTop: hp(1.1),
        paddingBottom: hp(1.1),
        backgroundColor: '#3F2E93',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerTitle: {
        fontSize: fp(2.2),
        fontWeight: '800',
        color: '#FFFFFF',
    },
    headerLogo: {
        width: wp(22),
        height: hp(3.2),
        resizeMode: 'contain',
    },
    headerRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerIconBtn: {
        width: wp(10),
        height: wp(10),
        borderRadius: wp(2),
        borderWidth: 1,
        borderColor: '#5B49A5',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: wp(2.5),
    },
    headerIcon: {
        width: fp(2.4),
        height: fp(2.4),
        resizeMode: 'contain',
        tintColor: '#FFFFFF',
    },
    headerHeart: {
        color: '#FFFFFF',
        fontSize: fp(2.6),
        lineHeight: fp(3),
        textAlign: 'center',
        includeFontPadding: false,
    },
    pressed: {
        opacity: 0.7,
    },

})