const express = require('express')
const router = express.Router()
const passport = require('passport')
const { isUserAuthenticated, authorizedRoles } = require('../middlewares/auth-middleware')
const { authLimiter } = require('../middlewares/rate-limit-middleware')
const { signInWithGoogle, signUpUser, signInUser, signOut, verifyEmail, resendVerificationEmail, forgotPassword, resetPassword } = require('../controllers/user/auth-controller')
const {getAllUsers, deleteUser, getUser, updateUserName, requestEmailChange, confirmEmailChange, cancelEmailChange, updateUserProfilePic, updateUserPassword, createPassword, getTotalNumberOfUsers} = require('../controllers/user/profile-controller')
const { addNewShippingAddress, getShippingAddress, getAllShippingAddress, updateShippingAddress, deleteShippingAddress, setDefaultShippingAddress } = require('../controllers/user/address-controller')
const { getCart, addToCart, updateCartItem, removeCartItem, clearCart } = require('../controllers/user/cart-controller')
const { upload } = require('../utils/upload-images')
const { FRONTEND_URL } = require('../config/env')


// ========================= AUTH ==============================
router.route('/users/auth/google').get(passport.authenticate('google'))
router.route('/users/auth/google/callback').get(passport.authenticate('google',{ failureRedirect: `${FRONTEND_URL}/signin`,session:false}),signInWithGoogle)
router.route('/users/signup').post(authLimiter, signUpUser)
router.route('/users/signin').post(authLimiter, signInUser)
router.route('/users/signout').post(signOut)
router.route('/users/verify-email').post(authLimiter, verifyEmail)
router.route('/users/verify-email/resend').post(authLimiter, resendVerificationEmail)
router.route('/users/password/forgot').post(authLimiter, forgotPassword)
router.route('/users/password/reset').patch(authLimiter, resetPassword)


// ========================= PROFILE ==============================
router.route('/admin/users').get(isUserAuthenticated,authorizedRoles('admin'),getAllUsers)
router.route('/admin/users/total').get(isUserAuthenticated,authorizedRoles('admin'),getTotalNumberOfUsers)
router.route('/admin/users/:id').delete(isUserAuthenticated,authorizedRoles('admin'),deleteUser)
router.route('/users/me').get(isUserAuthenticated,getUser)
router.route('/users/name').patch(isUserAuthenticated,updateUserName)
router.route('/users/email').patch(isUserAuthenticated, authLimiter, confirmEmailChange)
router.route('/users/email/change').post(isUserAuthenticated, authLimiter, requestEmailChange).delete(isUserAuthenticated, cancelEmailChange)
router.route('/users/profile-pic').patch(isUserAuthenticated, upload.single('image'), updateUserProfilePic)
router.route('/users/password').patch(isUserAuthenticated,updateUserPassword)
router.route('/users/password/new').patch(isUserAuthenticated,createPassword)




// ========================= SHIPPING ADDRESS ==============================
router.route('/users/address').post(isUserAuthenticated,addNewShippingAddress).get(isUserAuthenticated,getAllShippingAddress)
router.route('/users/address/:id').get(isUserAuthenticated,getShippingAddress).patch(isUserAuthenticated,updateShippingAddress).delete(isUserAuthenticated,deleteShippingAddress)
router.route('/users/address/:id/default').patch(isUserAuthenticated,setDefaultShippingAddress)

// ========================= CART PRODUCTS ==============================
router.route('/users/cart').get(isUserAuthenticated,getCart).delete(isUserAuthenticated,clearCart)
router.post('/users/cart/items',isUserAuthenticated,addToCart)
router.route('/users/cart/items/:variantId').patch(isUserAuthenticated,updateCartItem).delete(isUserAuthenticated,removeCartItem)

module.exports = router