import ReaderRegistration from '../ReaderRegistration';

export const metadata = {
  title: 'Reader registration | The Golf Business & GreenKeeping | Putter Press',
  description: 'Register to receive free digital editions of The Golf Business and GreenKeeping, or check and update your existing magazine delivery details.',
  robots: { index: false, follow: false },
};

export default function RegisterReader({searchParams}) {
  return <ReaderRegistration searchParams={searchParams} />;
}
