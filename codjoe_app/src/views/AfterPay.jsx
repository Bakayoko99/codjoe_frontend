import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import SEO from '../components/SEO';
import { useCodjoeData } from '../context/CodjoeContext';

// La commande est validée côté serveur par le webhook Stripe, parfois quelques secondes
// après le paiement : la page interroge son statut avant d'afficher la confirmation.
const POLL_INTERVAL_MS = 2000;
const MAX_ATTEMPTS = 10;

const STATES = {
    checking: {
        title: 'Confirmation du paiement…',
        text: 'Nous vérifions votre paiement auprès de Stripe. Cela ne prend que quelques secondes.'
    },
    completed: {
        title: 'Commande confirmée ! 🎉',
        text: 'Merci pour votre achat ! Votre commande est en préparation. Vous pouvez suivre son statut dans « Mes commandes ».'
    },
    pending: {
        title: 'Paiement en cours de validation',
        text: 'Votre paiement a bien été transmis. Votre commande apparaîtra comme payée dans « Mes commandes » dès que Stripe l’aura confirmé.'
    },
    failed: {
        title: "Le paiement n'a pas abouti",
        text: 'Votre paiement a été refusé ou annulé. Vous pouvez réessayer depuis votre panier.'
    }
};

const ICON_COLORS = {
    checking: 'bg-codjoe-biscuit',
    completed: 'bg-green-500',
    pending: 'bg-amber-500',
    failed: 'bg-red-500'
};

const ICON_PATHS = {
    completed: 'M5 13l4 4L19 7',
    pending: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
    failed: 'M6 18L18 6M6 6l12 12'
};

const AfterPay = () => {
    const [searchParams] = useSearchParams();
    const orderId = searchParams.get('order');
    // Paramètre ajouté par Stripe au retour d'un moyen de paiement avec redirection
    const paymentFailed = searchParams.get('redirect_status') === 'failed';

    const { getOrderById, getUserCart, userID } = useCodjoeData();
    const [status, setStatus] = useState(paymentFailed ? 'failed' : orderId ? 'checking' : 'pending');
    const [order, setOrder] = useState(null);

    useEffect(() => {
        if (!orderId || paymentFailed) return;

        let stopped = false;
        let timer;
        let attempts = 0;

        const checkOrder = async () => {
            attempts += 1;
            try {
                const data = await getOrderById(orderId);
                if (stopped) return;
                setOrder(data);
                if (data?.paymentStatus === 'completed') {
                    setStatus('completed');
                    return;
                }
                if (data?.paymentStatus === 'failed') {
                    setStatus('failed');
                    return;
                }
            } catch {
                // Erreur réseau passagère : on réessaie au prochain passage
                if (stopped) return;
            }

            if (attempts < MAX_ATTEMPTS) {
                timer = setTimeout(checkOrder, POLL_INTERVAL_MS);
            } else {
                setStatus('pending');
            }
        };

        checkOrder();

        return () => {
            stopped = true;
            clearTimeout(timer);
        };
        // getOrderById est recréée à chaque rendu du contexte : seule la commande suivie compte
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderId, paymentFailed]);

    // Le panier est vidé par le serveur à la confirmation du paiement : on recharge celui affiché
    useEffect(() => {
        if (status === 'completed' && userID) {
            getUserCart(userID);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status, userID]);

    const content = STATES[status];
    const primaryLink = status === 'failed'
        ? { to: '/cart', label: 'Retour au panier' }
        : { to: '/list', label: 'Continuer mes achats' };

    return (
        <>
        <SEO
            title="Votre commande - CODJOE"
            description="Confirmation de votre commande CODJOE."
            robots="noindex, nofollow"
        />
        <div className='min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 pt-20 flex items-center justify-center px-4'>
            <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="max-w-md w-full text-center"
            >
                {/* Icône d'état */}
                <motion.div
                    key={status}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 200 }}
                    className={`mx-auto mb-6 w-20 h-20 ${ICON_COLORS[status]} rounded-full flex items-center justify-center`}
                    aria-hidden="true"
                >
                    {status === 'checking' ? (
                        <div className="w-10 h-10 border-4 border-white/40 border-t-white rounded-full animate-spin" />
                    ) : (
                        <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d={ICON_PATHS[status]} />
                        </svg>
                    )}
                </motion.div>

                {/* Annoncé par les lecteurs d'écran à chaque changement d'état */}
                <div role="status" aria-live="polite">
                    <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                        {content.title}
                    </h1>
                    <p className="text-gray-600 text-base leading-relaxed mb-8">
                        {status === 'completed' && order?.orderNumber && (
                            <>Commande n°{order.orderNumber}<br /></>
                        )}
                        {content.text}
                    </p>
                </div>

                <div className="space-y-4">
                    <Link
                        to={primaryLink.to}
                        className="flex items-center justify-center w-full bg-codjoe-biscuit hover:bg-codjoe-biscuit/90 text-white h-14 rounded-full font-medium shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                    >
                        {primaryLink.label}
                    </Link>

                    <Link
                        to={'/orders'}
                        className="flex items-center justify-center w-full bg-white hover:bg-gray-50 text-gray-800 h-14 rounded-full font-medium border-2 border-gray-200 transition-all duration-300"
                    >
                        Mes commandes
                    </Link>
                </div>

                <p className="text-sm text-gray-500 mt-8">
                    Besoin d&apos;aide ? <Link to="/legal-info/terms" className="text-codjoe-biscuit hover:underline">Contactez-nous</Link>
                </p>
            </motion.div>
        </div>
        </>
    );
}

export default AfterPay;
