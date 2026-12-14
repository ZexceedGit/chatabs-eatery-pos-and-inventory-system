import '../../pages-css/StoryExpanded.css'
import Navbar from '../../components/Navbar/Navbar'
import Footer from '../../components/Footer/Footer'
import MainStory from '../../assets/images/Story1.jpg'
import Story1 from '../../assets/images/ExpandedStory1.png'
import Story2 from '../../assets/images/ExpandedStory2.png'
import Story3 from '../../assets/images/ExpandedStory3.png'
import Story4 from '../../assets/images/ExpandedStory4.png'

const StoryExpanded = () => {
    return (
        <>
            <Navbar />

            <main className="story-expanded">
                <section className="title">
                    <span className="story-eyebrow">
                        A FAMILY-RUN EATERY · SINCE 2020
                    </span>

                    <h1>Our Story</h1>

                    <p>
                        From a simple family dream to a place where people
                        gather over good food and familiar flavors, every
                        chapter of Chatabs has been shaped by the people
                        around our table.
                    </p>
                </section>

                <section className="main-story">
                    <div className="story-text">
                        <span className="story-section-label">
                            A MESSAGE FROM OUR FAMILY
                        </span>

                        <h2>A Letter to Our Visitor</h2>

                        <div className="text-paragraph">
                            <p>
                                Welcome to Chatabs. What began as a simple
                                family dream has grown into a place where we
                                share the food and flavors we love. Every
                                dish is made with care, and we hope each
                                visit feels warm, familiar, and special.
                            </p>

                            <p>
                                We are truly grateful to everyone who has
                                supported Chatabs along the way. Every
                                customer who walks through our doors becomes
                                part of our story and reminds us why we
                                started. As a family-run eatery, we hope to
                                keep serving good food with genuine care
                                while growing with our community. Thank you
                                for choosing Chatabs and being part of our
                                journey.
                            </p>
                        </div>

                        <div className="story-signature">
                            <span className="story-signature-line"></span>
                            <span>With gratitude, The Chatabs Family</span>
                        </div>
                    </div>

                    <div className="story-image">
                        <img src={MainStory} alt="The Chatabs family story" />

                        <span className="story-image-caption">
                            A family dream since 2020
                        </span>
                    </div>
                </section>

                <section className="story-journey">
                    <div className="story-timeline-heading">
                        <span className="story-section-label">
                            THE JOURNEY SO FAR
                        </span>

                        <h2>Growing One Chapter at a Time</h2>

                        <p>
                            Every year brought new experiences, new faces,
                            and more reasons to keep doing what we love.
                        </p>
                    </div>

                    <div className="story-timeline">
                        <article className="story-card">
                            <div className="mini-image">
                                <img src={Story1} alt="Chatabs in 2020" />
                            </div>

                            <div className="mini-text">
                                <span className="story-chapter">
                                    CHAPTER 01
                                </span>

                                <h1>2020</h1>

                                <h2>Where It All Began</h2>

                                <p>
                                    Welcome to Chatabs. What began as a
                                    simple family dream has grown into a
                                    place where we share food, flavors, and
                                    moments made with care. We hope every
                                    visit feels warm and special.
                                </p>
                            </div>
                        </article>

                        <article className="story-card">
                            <div className="mini-image">
                                <img src={Story2} alt="Chatabs in 2021" />
                            </div>

                            <div className="mini-text">
                                <span className="story-chapter">
                                    CHAPTER 02
                                </span>

                                <h1>2021</h1>

                                <h2>Growing With Our Community</h2>

                                <p>
                                    As more people discovered Chatabs, our
                                    little family dream continued to grow.
                                    We are grateful for every customer who
                                    walked through our doors and became
                                    part of our journey.
                                </p>
                            </div>
                        </article>

                        <article className="story-card">
                            <div className="mini-image">
                                <img src={Story3} alt="Chatabs in 2022" />
                            </div>

                            <div className="mini-text">
                                <span className="story-chapter">
                                    CHAPTER 03
                                </span>

                                <h1>2022</h1>

                                <h2>More Than Just Food</h2>

                                <p>
                                    We believe that good food brings people
                                    together. Every meal we prepare is an
                                    opportunity to create meaningful moments,
                                    share happiness, and make everyone feel
                                    at home.
                                </p>
                            </div>
                        </article>

                        <article className="story-card">
                            <div className="mini-image">
                                <img src={Story4} alt="Chatabs in 2023" />
                            </div>

                            <div className="mini-text">
                                <span className="story-chapter">
                                    CHAPTER 04
                                </span>

                                <h1>2023</h1>

                                <h2>Our Journey Continues</h2>

                                <p>
                                    Today, we continue to serve our community
                                    with the same passion and dedication
                                    that started it all. Thank you for being
                                    part of the Chatabs story.
                                </p>
                            </div>
                        </article>
                    </div>
                </section>

                <section className="story-closing">
                    <div className="story-closing-heading">
                        <span className="story-section-label">
                            A NOTE TO OUR GUESTS
                        </span>

                        <h2>
                            And You're
                            <span>Part of It.</span>
                        </h2>

                        <span className="story-closing-accent"></span>
                    </div>

                    <div className="story-closing-message">
                        <p>
                            Every meal shared, every familiar face, and every
                            visit adds something special to our journey.
                            Thank you for choosing Chatabs and being part
                            of our story. We look forward to welcoming you
                            again.
                        </p>

                        <div className="story-closing-signoff">
                            <span></span>
                            THANK YOU FOR BEING HERE
                        </div>
                    </div>
                </section>
            </main>

            <Footer />
        </>
    )
}

export default StoryExpanded