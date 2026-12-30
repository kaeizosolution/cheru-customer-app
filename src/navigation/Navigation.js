import { StyleSheet, Text, View } from 'react-native'
import React from 'react'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { NavigationContainer } from '@react-navigation/native';
import Splash from '../screens/Splash/Splash';
import Review from '../screens/Review/Review';
import Listing from '../screens/Product/Listing';
import My from '../screens/My/My';
import Dashboard from '../screens/My/Dashboard';
import Address from '../screens/My/Address';
import Account from '../screens/My/Account';
import Wishlist from '../screens/My/Wishlist';
import Order from '../screens/My/Order';
import Addreview from '../screens/Review/Addreview';
import Cart from '../screens/Shoppingcart/Cart';
import Deliveryaddress from '../screens/Shoppingcart/Deliveryaddress';
import Payment from '../screens/Shoppingcart/Payment';
import Ordercomplete from '../screens/Shoppingcart/Ordercomplete';
import Orderdetail from '../screens/Shoppingcart/Orderdetail';
import Login from '../screens/Auth/Login';
import Register from '../screens/Auth/Register';
import Forgotpassword from '../screens/Auth/Forgotpassword';
import Productdesc from '../screens/Product/Productdesc';
import Home from '../screens/Home/Home';
import Categories from '../screens/Product/Categories';
import Termsnconditions from '../screens/My/Termsnconditions';
import Wallet from '../screens/My/Wallet';
import Returns from '../screens/My/Returns';
import Chat from '../screens/Chat/Chat';

const Navigation = () => {

  const stack = createNativeStackNavigator();

  return (
    <NavigationContainer>
      <stack.Navigator screenOptions={{ headerShown: false}}>

        <stack.Screen name="Splash" component={Splash} />
        <stack.Screen name="Login" component={Login} />
        <stack.Screen name="Register" component={Register} /> 
        <stack.Screen name="Forgotpassword" component={Forgotpassword} /> 

        <stack.Screen name="Home" component={Home} />
        <stack.Screen name="Categories" component={Categories} />
        
        <stack.Screen name="Productdesc" component={Productdesc} />
        <stack.Screen name="Chat" component={Chat} />
       
        <stack.Screen name="Orderdetail" component={Orderdetail} />
        <stack.Screen name="Ordercomplete" component={Ordercomplete} />
        <stack.Screen name="Payment" component={Payment} />
        <stack.Screen name="Deliveryaddress" component={Deliveryaddress} />
        <stack.Screen name="Cart" component={Cart} />
        <stack.Screen name="Review" component={Review} />
        <stack.Screen name="Addreview" component={Addreview} />

        <stack.Screen name="My" component={My} />
        <stack.Screen name="MyDashboard" component={Dashboard} />
        <stack.Screen name="Order" component={Order} />
        <stack.Screen name="Returns" component={Returns} />
        <stack.Screen name="Address" component={Address} />
        <stack.Screen name="Account" component={Account} />
        <stack.Screen name="Wishlist" component={Wishlist} />
        <stack.Screen name="Wallet" component={Wallet} />
        <stack.Screen name="Termsnconditions" component={Termsnconditions} />
        
        <stack.Screen name="Listing" component={Listing} />


      </stack.Navigator>
    </NavigationContainer>

  )
}

export default Navigation

const styles = StyleSheet.create({})