import { motion } from 'motion/react';

export const EASE = [0.22, 1, 0.36, 1];

/** Fades and lifts its content in, once, as it scrolls into view. */
export function Reveal({ as = 'div', delay = 0, y = 24, ...props }) {
    const Tag = motion[as];
    return (
        <Tag
            initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, ease: EASE, delay }} {...props}
        />
    );
}
