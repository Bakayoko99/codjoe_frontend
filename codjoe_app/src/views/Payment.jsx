import { useEffect, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import { motion } from 'framer-motion';
import { useCodjoeData } from '../context/CodjoeContext';
import CheckoutForm from '../components/CheckoutForm';
import SEO from '../components/SEO';

const stripePromise = loadStripe(import.meta.env.VITE_REACT_APP_STRIPE_PUBLIC_KEY)

const Payment = () => {

    const { startCheckout, userCart, userID } = useCodjoeData()
    // Récapitulatif renvoyé par le serveur : c'est lui qui calcule le montant à payer
    const [checkout, setCheckout] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        // userID est renseigné par le contexte à partir du token, après le premier rendu
        if (!userID) return;
        let cancelled = false;

        const initPayment = async () => {
            try {
                setIsLoading(true);
                setError(null);
                const data = await startCheckout();
                if (!cancelled) setCheckout(data);
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.message || "Impossible d'initialiser le paiement. Veuillez réessayer.");
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        initPayment();
        return () => { cancelled = true; };
        // startCheckout est recréée à chaque rendu du contexte : on ne prépare un paiement que si l'utilisateur change
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userID]);

    const appearance = {
        theme: 'flat',
        variables: {
            colorPrimary: '#C29F75',
            colorBackground: '#ffffff',
            colorText: '#1f2937',
            colorDanger: '#ef4444',
            fontFamily: 'system-ui, sans-serif',
            borderRadius: '12px',
            fontSizeBase: '16px',
        },
        rules: {
            '.Input': {
                border: '1px solid #e5e7eb',
                boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
            },
            '.Input:focus': {
                border: '1px solid #C29F75',
                boxShadow: '0 0 0 3px rgba(194, 159, 117, 0.1)',
            },
        }
    }

    const stripeOptions = {
        clientSecret: checkout?.clientSecret,
        appearance,
    }

    const formatPrice = (amount) => (Number(amount) || 0).toFixed(2);

    // Le serveur ne renvoie pas les images : on reprend celles du panier affiché
    const imageFor = (item) => {
        const cart = Array.isArray(userCart) ? userCart : [];
        return cart.find((cartItem) =>
            String(cartItem.id) === String(item.productId) &&
            String(cartItem.size).toUpperCase() === String(item.size).toUpperCase()
        )?.mainImg;
    };

    // Appelé par le formulaire si le panier a changé : le nouveau total est affiché avant de payer
    const updateCheckout = (summary) => setCheckout((previous) => ({ ...previous, ...summary }));

    return (
        <>
        <SEO
            title="Paiement sécurisé - CODJOE"
            description="Finalisez votre achat CODJOE en toute sécurité."
            robots="noindex, nofollow"
        />
        <div className='min-h-screen bg-gradient-to-br from-gray-50 to-white pt-20 pb-10'>
            <div className='max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8'>
                {/* Header */}
                <motion.div 
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className='text-center mb-8'
                >
                    <h1 className='text-3xl sm:text-4xl font-bold text-gray-900 mb-2'>Paiement sécurisé</h1>
                    <p className='text-gray-600'>Finalisez votre achat en toute sécurité</p>
                </motion.div>

                {isLoading ? (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className='flex flex-col items-center justify-center py-20'
                    >
                        <div className="w-16 h-16 border-4 border-gray-200 border-t-[#C29F75] rounded-full animate-spin mb-4"></div>
                        <p className='text-gray-600 text-lg'>Préparation du paiement sécurisé...</p>
                    </motion.div>
                ) : error ? (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className='bg-red-50 border border-red-200 rounded-xl p-6 text-center'
                    >
                        <div className='text-red-500 text-5xl mb-4'>⚠️</div>
                        <h2 className='text-xl font-bold text-red-900 mb-2'>Erreur de paiement</h2>
                        <p className='text-red-700 mb-4'>{error}</p>
                        <button
                            onClick={() => window.location.reload()}
                            className='bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors'
                        >
                            Réessayer
                        </button>
                    </motion.div>
                ) : checkout && (
                    <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
                        {/* Formulaire de paiement */}
                        <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.1 }}
                            className='lg:col-span-2'
                        >
                            <div className='bg-white rounded-2xl shadow-xl p-6 sm:p-8'>
                                <h2 className='text-2xl font-bold text-gray-900 mb-6'>Détails du paiement</h2>
                                <Elements stripe={stripePromise} options={stripeOptions}>
                                    <CheckoutForm
                                        paymentIntentId={checkout.paymentIntentId}
                                        onCheckoutUpdate={updateCheckout}
                                    />
                                </Elements>
                            </div>
                        </motion.div>

                        {/* Résumé de la commande */}
                        <motion.div 
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.2 }}
                            className='lg:col-span-1'
                        >
                            <div className='bg-white rounded-2xl shadow-xl p-6 sticky top-24'>
                                <h2 className='text-xl font-bold text-gray-900 mb-4'>Récapitulatif de commande</h2>
                                
                                {/* Liste des produits */}
                                <div className='space-y-3 mb-6 max-h-60 overflow-y-auto'>
                                    {checkout.items.map((item) => (
                                        <div key={`${item.productId}-${item.size}`} className='flex gap-3 pb-3 border-b border-gray-100 last:border-0'>
                                            {imageFor(item) && (
                                                <img 
                                                    src={imageFor(item)}
                                                    alt={item.productName}
                                                    className='w-16 h-16 object-cover rounded-lg'
                                                />
                                            )}
                                            <div className='flex-1 min-w-0'>
                                                <p className='font-semibold text-sm text-gray-900 truncate'>{item.productName}</p>
                                                <p className='text-xs text-gray-500'>Taille : {item.size}</p>
                                                <p className='text-xs text-gray-500'>Qté : {item.quantity}</p>
                                            </div>
                                            <p className='font-semibold text-sm text-gray-900'>€{formatPrice(item.productPrice)}</p>
                                        </div>
                                    ))}
                                </div>

                                {/* Totaux */}
                                <div className='space-y-3 pt-4 border-t-2 border-gray-200'>
                                    <div className='flex justify-between text-gray-700'>
                                        <span>Sous-total</span>
                                        <span className='font-semibold'>€{formatPrice(checkout.subtotal)}</span>
                                    </div>

                                    <div className='flex justify-between text-gray-700'>
                                        <span>Livraison</span>
                                        <span className='font-semibold'>€{formatPrice(checkout.shippingFee)}</span>
                                    </div>

                                    <div className='h-px bg-gray-200' />

                                    <div className='flex justify-between text-lg font-bold text-gray-900'>
                                        <span>Total</span>
                                        <span className='text-[#C29F75]'>€{formatPrice(checkout.total)}</span>
                                    </div>
                                </div>

                                {/* Security badges */}
                                <div className='mt-6 pt-6 border-t border-gray-200'>
                                    <div className='space-y-2 text-xs text-gray-600'>
                                        <div className='flex items-center gap-2'>
                                            <span className='text-green-500'>🔒</span>
                                            <span>Chiffrement SSL sécurisé</span>
                                        </div>
                                        <div className='flex items-center gap-2'>
                                            <span className='text-green-500'>✓</span>
                                            <span>Paiement propulsé par Stripe</span>
                                        </div>
                                        <div className='flex items-center gap-2'>
                                            <span className='text-green-500'>✓</span>
                                            <span>Vos données sont protégées</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </div>
        </div>
        </>
    );
}

export default Payment;
